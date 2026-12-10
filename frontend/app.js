// ==============================================================
// CONFIGURACIÓN GLOBAL Y CONEXIÓN CON BACKEND API RESILIENTE
// ==============================================================
// Detecta automáticamente si se ejecuta en Live Server (5500), file:// o el servidor Node (3000)
const API_URL = (window.location.protocol === 'file:' || (window.location.port && window.location.port !== '3000'))
    ? 'http://localhost:3000/api'
    : '/api';

const TELEFONO_WHATSAPP = "56912345678";

// Función de sanitización contra Cross-Site Scripting (XSS)
function escapeHtml(text) {
    if (!text && text !== 0) return '';
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// Cache local de maquinarias cargadas
let listaMaquinarias = [];

// Fotos locales complementarias de alta resolución (100% offline y resilientes a desconexión)
const GALERIAS_EXTRA = {
    suelo: [
        'img/siembra_tractores_espera.jpg',
        'img/corte_segadora_forraje_campo.jpg',
        'img/siembra_cabina_terreno.jpg',
        'img/siembra_gaspardo_carga_fertilizante.jpg'
    ],
    siembra: [
        'img/siembra_tractores_espera.jpg',
        'img/siembra_gaspardo_carga_fertilizante.jpg',
        'img/siembra_cabina_terreno.jpg',
        'img/siembra_transporte_cama_baja.jpg'
    ],
    forrajes: [
        'img/embolado_rotoenfardadora_kuhn.jpg',
        'img/corte_segadora_forraje_campo.jpg',
        'img/embolado_fardos_campo.jpg'
    ],
    traslado: [
        'img/siembra_transporte_cama_baja.jpg',
        'img/siembra_tractores_espera.jpg'
    ]
};

document.addEventListener('DOMContentLoaded', () => {

    // ==========================================
    // 0. MENÚ NAVEGACIÓN MÓVIL (HAMBURGUESA)
    // ==========================================
    const menuToggle = document.getElementById('menu-toggle');
    const navMenu = document.getElementById('nav-menu');

    if (menuToggle && navMenu) {
        menuToggle.addEventListener('click', () => {
            navMenu.classList.toggle('active');
            const icon = menuToggle.querySelector('i');
            if (icon) {
                icon.classList.toggle('fa-bars');
                icon.classList.toggle('fa-xmark');
            }
        });
    }

    // ==========================================
    // 1. RENDERIZADO DINÁMICO DE MAQUINARIA DESDE LA BD
    // ==========================================
    const gridMaquinarias = document.getElementById('grid-maquinarias');
    const gridHomeMaq = document.getElementById('grid-home-maquinarias');

    function renderMaquinariaCard(m) {
        const isDisponible = m.estado === 'Disponible';
        const tagClass = isDisponible ? 'tag-disponible' : (m.estado === 'En Terreno' ? 'tag-ocupado' : 'tag-ocupado');
        const tagIcon = isDisponible ? 'fa-circle-check' : 'fa-clock';

        const safeNombre = escapeHtml(m.nombre);
        const safeCat = escapeHtml(m.categoria_nombre || m.categoria_id);
        const safeSpecLabel = escapeHtml(m.tipo_maquinaria_nombre || 'Especificación');
        const safeSpecValor = escapeHtml(m.especificacion_tecnica || 'Estándar');
        const safePrecio = escapeHtml(m.precio_texto || 'Tarifa a convenir según predio');
        const safeImg = escapeHtml(m.imagen_url || 'img/siembra_tractores_espera.jpg');

        const mensajeWa = `Hola Agrícola Santa Marta y Zúñiga, quisiera consultar por el equipo: ${m.nombre} (Estado: ${m.estado}). Me gustaría evaluar condiciones y tarifa para mi predio.`;

        return `
            <div class="card card-clickable" data-id="${m.id}" data-categoria="${escapeHtml(m.categoria_id)}" tabindex="0" role="button" aria-label="Ver detalles de ${safeNombre}">
                <img src="${safeImg}" alt="${safeNombre}" class="card-img" loading="lazy" onerror="this.onerror=null; this.src='img/siembra_tractores_espera.jpg';">
                <div class="card-tag ${tagClass}"><i class="fa-solid ${tagIcon}"></i> ${escapeHtml(m.estado)}</div>
                <h3>${safeNombre}</h3>
                <p><i class="fa-solid fa-layer-group"></i> <strong>Categoría:</strong> ${safeCat}</p>
                <p><i class="fa-solid fa-gear"></i> <strong>${safeSpecLabel}:</strong> ${safeSpecValor}</p>
                <p class="precio">${safePrecio}</p>
                
                <div class="card-action-bar">
                    <button type="button" class="btn-card-detail btn-ver-detalle" data-id="${m.id}">
                        <i class="fa-solid fa-images"></i> Ver Fotos & Detalle
                    </button>
                    <a href="https://wa.me/${TELEFONO_WHATSAPP}?text=${encodeURIComponent(mensajeWa)}" target="_blank" rel="noopener" class="btn-wsp-compact btn-wsp-direct" title="Contactar por WhatsApp">
                        <i class="fa-brands fa-whatsapp"></i>
                    </a>
                </div>
            </div>
        `;
    }

    async function cargarCatalogoMaquinarias() {
        if (!gridMaquinarias && !gridHomeMaq) return;

        try {
            const res = await fetch(`${API_URL}/maquinarias`);
            if (!res.ok) throw new Error(`HTTP error ${res.status}`);
            const json = await res.json();
            listaMaquinarias = json.data || [];

            if (gridMaquinarias) {
                if (listaMaquinarias.length === 0) {
                    gridMaquinarias.innerHTML = `<div style="grid-column: 1 / -1; text-align:center; padding:30px; color:#64748b;">
                        <i class="fa-solid fa-tractor fa-2x"></i>
                        <p style="margin-top:10px;">No hay maquinarias activas en este momento.</p>
                    </div>`;
                } else {
                    gridMaquinarias.innerHTML = listaMaquinarias.map(renderMaquinariaCard).join('');
                    activarFiltrosMaquinaria();
                    activarEventosMarketplace();
                }
            }

            if (gridHomeMaq) {
                const destacados = listaMaquinarias.slice(0, 3);
                gridHomeMaq.innerHTML = destacados.map(renderMaquinariaCard).join('');
                activarEventosMarketplace();
            }
        } catch (err) {
            console.error('Error cargando catálogo desde BD:', err);
            const errorHtml = `
                <div style="grid-column: 1 / -1; text-align:center; padding:30px; background:#fff1f2; border:1px solid #fecdd3; border-radius:8px; color:#be123c;">
                    <i class="fa-solid fa-circle-exclamation fa-2x"></i>
                    <p style="margin-top:10px; font-weight:700;">No se pudo conectar con el servidor local SIGAM (${API_URL}).</p>
                    <p style="font-size:0.9rem; color:#881337;">Asegúrate de haber iniciado el servidor ejecutando <code>iniciar_servidor.bat</code> o <code>node backend/server.js</code>.</p>
                </div>
            `;
            if (gridMaquinarias) gridMaquinarias.innerHTML = errorHtml;
            if (gridHomeMaq) gridHomeMaq.innerHTML = errorHtml;
        }
    }

    cargarCatalogoMaquinarias();

    // ==========================================
    // 2. MODAL TIPO MARKETPLACE (FOTOS Y DETALLES)
    // ==========================================
    const modalMarketplace = document.getElementById('modal-marketplace');
    const modalBody = document.getElementById('modal-marketplace-body');
    const btnCerrarModal = document.getElementById('btn-cerrar-marketplace');

    function abrirDetalleMarketplace(id) {
        if (!modalMarketplace || !modalBody) return;
        const maq = listaMaquinarias.find(item => item.id == id);
        if (!maq) return;

        // Construir lista de imágenes para la galería local
        const extras = GALERIAS_EXTRA[maq.categoria_id] || [];
        const imagenes = [maq.imagen_url, ...extras.filter(url => url !== maq.imagen_url)].filter(Boolean).slice(0, 4);

        const isDisponible = maq.estado === 'Disponible';
        const tagClass = isDisponible ? 'tag-disponible' : 'tag-ocupado';
        const tagIcon = isDisponible ? 'fa-circle-check' : 'fa-clock';
        const precioDisplay = escapeHtml(maq.precio_texto || 'Tarifa a convenir según predio');

        const safeNombre = escapeHtml(maq.nombre);
        const safeCat = escapeHtml(maq.categoria_nombre || maq.categoria_id);
        const safeSpecLabel = escapeHtml(maq.tipo_maquinaria_nombre || 'Especificación');
        const safeSpecValor = escapeHtml(maq.especificacion_tecnica || 'Estándar');
        const safeServ = escapeHtml(maq.servicio_nombre || 'Faena Agrícola Integral');

        const mensajeWa = `Hola Agrícola Santa Marta y Zúñiga, vi en el catálogo el equipo "${maq.nombre}" (${maq.especificacion_tecnica || maq.patente || ''}). Deseo solicitar cotización y consultar disponibilidad de faena.`;

        modalBody.innerHTML = `
            <div class="marketplace-layout">
                <!-- Columna Izquierda: Galería de Fotos interactiva -->
                <div class="marketplace-gallery">
                    <div class="marketplace-main-img-wrap">
                        <img id="marketplace-active-img" src="${escapeHtml(imagenes[0])}" alt="${safeNombre}" class="marketplace-main-img" onerror="this.onerror=null; this.src='img/siembra_tractores_espera.jpg';">
                        <div class="card-tag ${tagClass} marketplace-tag">
                            <i class="fa-solid ${tagIcon}"></i> ${escapeHtml(maq.estado)}
                        </div>
                    </div>

                    ${imagenes.length > 1 ? `
                        <div class="marketplace-thumbs">
                            ${imagenes.map((img, idx) => `
                                <img src="${escapeHtml(img)}" alt="Vista ${idx + 1}" class="marketplace-thumb ${idx === 0 ? 'active' : ''}" data-target-src="${escapeHtml(img)}" onerror="this.onerror=null; this.src='img/siembra_tractores_espera.jpg';">
                            `).join('')}
                        </div>
                    ` : ''}
                </div>

                <!-- Columna Derecha: Detalles del equipo estilo Marketplace -->
                <div class="marketplace-info">
                    <div>
                        <span class="marketplace-header-badge">
                            <i class="fa-solid fa-tag"></i> SIGAM ID #${maq.id}
                        </span>
                        <h2 class="marketplace-title" id="modal-maq-titulo">${safeNombre}</h2>

                        <div class="marketplace-price-box">
                            <div class="marketplace-price-label">Valor estimado / Modalidad</div>
                            <div class="marketplace-price-val">${precioDisplay}</div>
                        </div>

                        <div class="marketplace-specs">
                            <div class="spec-item">
                                <span>Categoría</span>
                                <strong>${safeCat}</strong>
                            </div>
                            <div class="spec-item">
                                <span>${safeSpecLabel}</span>
                                <strong>${safeSpecValor}</strong>
                            </div>
                            <div class="spec-item">
                                <span>Servicio Asociado</span>
                                <strong>${safeServ}</strong>
                            </div>
                            <div class="spec-item">
                                <span>Condición Operativa</span>
                                <strong style="color: ${isDisponible ? '#10b981' : '#e11d48'};">${escapeHtml(maq.estado)}</strong>
                            </div>
                        </div>

                        <p class="marketplace-desc">
                            Equipo agrícola de alto rendimiento integrado a la flota de Agrícola Santa Marta y Zúñiga SpA.
                            Incluye operador capacitado, combustible y monitoreo técnico para asegurar máxima eficiencia en terreno.
                        </p>

                        <ul class="marketplace-guarantees">
                            <li><i class="fa-solid fa-check"></i> Operador calificado y con experiencia predial</li>
                            <li><i class="fa-solid fa-check"></i> Mantenimiento preventivo al día según pauta SIGAM</li>
                            <li><i class="fa-solid fa-check"></i> Cobertura y traslado disponible a toda la zona</li>
                        </ul>
                    </div>

                    <div class="marketplace-actions">
                        <a href="https://wa.me/${TELEFONO_WHATSAPP}?text=${encodeURIComponent(mensajeWa)}" target="_blank" rel="noopener" class="marketplace-btn-wsp">
                            <i class="fa-brands fa-whatsapp fa-lg"></i> Consultar Disponibilidad por WhatsApp
                        </a>
                    </div>
                </div>
            </div>
        `;

        // Activar miniaturas para alternar la foto principal
        const thumbs = modalBody.querySelectorAll('.marketplace-thumb');
        const mainImg = modalBody.querySelector('#marketplace-active-img');

        thumbs.forEach(thumb => {
            thumb.addEventListener('click', (e) => {
                e.stopPropagation();
                thumbs.forEach(t => t.classList.remove('active'));
                thumb.classList.add('active');
                mainImg.style.opacity = '0.3';
                setTimeout(() => {
                    mainImg.src = thumb.getAttribute('data-target-src');
                    mainImg.style.opacity = '1';
                }, 150);
            });
        });

        modalMarketplace.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function cerrarMarketplace() {
        if (!modalMarketplace) return;
        modalMarketplace.classList.remove('active');
        document.body.style.overflow = '';
    }

    if (btnCerrarModal) {
        btnCerrarModal.addEventListener('click', cerrarMarketplace);
    }

    if (modalMarketplace) {
        modalMarketplace.addEventListener('click', (e) => {
            if (e.target === modalMarketplace) {
                cerrarMarketplace();
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && modalMarketplace.classList.contains('active')) {
                cerrarMarketplace();
            }
        });
    }

    function activarEventosMarketplace() {
        const tarjetas = document.querySelectorAll('.card-clickable');
        tarjetas.forEach(card => {
            const id = card.getAttribute('data-id');

            card.addEventListener('click', (e) => {
                if (e.target.closest('.btn-wsp-direct')) {
                    return;
                }
                abrirDetalleMarketplace(id);
            });

            card.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    abrirDetalleMarketplace(id);
                }
            });
        });
    }

    // ==========================================
    // 3. FILTRADO DE MAQUINARIA POR CATEGORÍA
    // ==========================================
    function activarFiltrosMaquinaria() {
        const botonesCategoria = document.querySelectorAll('.btn-categoria');
        const tarjetas = document.querySelectorAll('#grid-maquinarias .card');

        if (botonesCategoria.length > 0 && tarjetas.length > 0) {
            tarjetas.forEach(card => {
                card.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
            });

            function filtrar(cat) {
                tarjetas.forEach(card => {
                    const cardCat = card.getAttribute('data-categoria');
                    if (cat === 'todas' || cardCat === cat) {
                        card.style.display = 'flex';
                        setTimeout(() => {
                            card.style.opacity = '1';
                            card.style.transform = 'translateY(0)';
                        }, 10);
                    } else {
                        card.style.opacity = '0';
                        card.style.transform = 'translateY(10px)';
                        setTimeout(() => {
                            card.style.display = 'none';
                        }, 300);
                    }
                });
            }

            botonesCategoria.forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.preventDefault();
                    botonesCategoria.forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    filtrar(btn.getAttribute('data-filter'));
                });
            });
        }
    }

    // ==========================================
    // 4. RENDERIZADO DINÁMICO DE SERVICIOS DESDE LA BD (SINCRONIZADO CON ADMIN)
    // ==========================================
    const gridServiciosDinamicos = document.getElementById('grid-servicios-dinamicos');
    async function cargarServiciosEnPagina() {
        if (!gridServiciosDinamicos) return;

        try {
            const res = await fetch(`${API_URL}/servicios?t=${Date.now()}`);
            if (!res.ok) {
                gridServiciosDinamicos.innerHTML = '<p style="text-align:center; grid-column: 1 / -1; color:#ef4444;">No fue posible cargar los servicios.</p>';
                return;
            }
            const json = await res.json();
            if (json.ok && Array.isArray(json.data)) {
                if (json.data.length === 0) {
                    gridServiciosDinamicos.innerHTML = '<p style="text-align:center; grid-column: 1 / -1; color:#64748b;">No hay servicios registrados en la base de datos.</p>';
                    return;
                }

                gridServiciosDinamicos.innerHTML = json.data.map(s => {
                    const safeNombre = escapeHtml(s.nombre);
                    // Solo usar la descripción real de la base de datos (sin textos hardcodeados sustitutivos)
                    const safeDesc = s.descripcion && s.descripcion.trim() 
                        ? escapeHtml(s.descripcion) 
                        : '<span style="color:#94a3b8; font-style:italic;">Descripción pendiente de configuración</span>';
                    const safeIcon = escapeHtml(s.icono || 'fa-tractor');
                    // Enlace directo a la ficha dinámica con su ID real
                    const safeLink = `servicio-detalle.html?id=${encodeURIComponent(s.id)}`;
                    const safeUnidad = escapeHtml(s.unidad || 'Hectáreas');

                    return `
                        <a href="${safeLink}" class="servicio-card-link">
                            <div class="servicio-card">
                                <div class="icono-servicio">
                                    <i class="fa-solid ${safeIcon}"></i>
                                </div>
                                <h3>${safeNombre}</h3>
                                <p>${safeDesc}</p>
                                <div style="margin-top: auto; padding-top: 15px;">
                                    <span style="display: inline-block; font-size: 0.8rem; font-weight: 600; color: #2d6a4f; background: #e8f5e9; padding: 4px 10px; border-radius: 6px; margin-bottom: 10px;">
                                        <i class="fa-solid fa-ruler"></i> Unidad: ${safeUnidad}
                                    </span>
                                    <span class="link-detalle" style="display: block;">Ver detalles del servicio &rarr;</span>
                                </div>
                            </div>
                        </a>
                    `;
                }).join('');
            }
        } catch (e) {
            console.error('Error cargando servicios dinámicos desde la BD:', e);
            gridServiciosDinamicos.innerHTML = '<p style="text-align:center; grid-column: 1 / -1; color:#ef4444;">Error de conexión con la base de datos.</p>';
        }
    }
    cargarServiciosEnPagina();

    // Sincronización en tiempo real: al volver a la pestaña index.html o al recibir evento de cambio desde admin.html
    window.addEventListener('focus', () => {
        cargarServiciosEnPagina();
        if (typeof sincronizarServiciosWeb === 'function') sincronizarServiciosWeb();
    });

    window.addEventListener('storage', (e) => {
        if (e.key === 'sigam_servicios_timestamp') {
            cargarServiciosEnPagina();
            if (typeof sincronizarServiciosWeb === 'function') sincronizarServiciosWeb();
        }
    });

    try {
        const canalSync = new BroadcastChannel('sigam_channel');
        canalSync.onmessage = (event) => {
            if (event.data && event.data.tipo === 'SERVICIOS_ACTUALIZADOS') {
                cargarServiciosEnPagina();
                if (typeof sincronizarServiciosWeb === 'function') sincronizarServiciosWeb();
            }
        };
    } catch (e) {
        // BroadcastChannel opcional si el navegador no lo soporta
    }

    // ==========================================
    // 4.1 CARGA DE SERVICIOS EN FORMULARIO WEB
    // ==========================================
    const selectWebServicio = document.getElementById('web-servicio');
    async function sincronizarServiciosWeb() {
        if (!selectWebServicio) return;

        try {
            const res = await fetch(`${API_URL}/servicios?t=${Date.now()}`);
            if (!res.ok) return;
            const json = await res.json();
            if (json.ok && Array.isArray(json.data) && json.data.length > 0) {
                selectWebServicio.innerHTML = json.data.map(s => {
                    return `<option value="${escapeHtml(s.id)}" data-tarifa="${s.tarifa_estimada}" data-unidad="${escapeHtml(s.unidad)}">${escapeHtml(s.nombre)}</option>`;
                }).join('');
                return;
            }
        } catch (e) {
            console.log('Usando servicios principales por defecto en selector');
        }

        // Fallback por defecto si no responde la API
        const serviciosPrincipales = [
            { id: 'tractor', nombre: 'Preparación y Movimiento de Suelo' },
            { id: 'siembra', nombre: 'Siembra de Precisión' },
            { id: 'forrajes', nombre: 'Heno y Forrajes' },
            { id: 'transporte', nombre: 'Traslado' }
        ];
        selectWebServicio.innerHTML = serviciosPrincipales.map(s => 
            `<option value="${s.id}">${s.nombre}</option>`
        ).join('');
    }
    sincronizarServiciosWeb();

    // ==========================================
    // 5. FORMULARIO DE SOLICITUD DE FAENA WEB
    // ==========================================
    const formSolicitudWeb = document.getElementById('form-solicitud-web');
    const msgSolicitudWeb = document.getElementById('web-solicitud-msg');
    const btnWebWspDirect = document.getElementById('btn-web-wsp-direct');

    if (btnWebWspDirect) {
        btnWebWspDirect.addEventListener('click', () => {
            const cliente = document.getElementById('web-cliente')?.value || 'un cliente interesado';
            const sector = document.getElementById('web-ubicacion')?.value || 'mi predio';
            const msg = `Hola Agrícola Santa Marta y Zúñiga, soy ${cliente}. Deseo cotizar y conversar la tarifa para una faena agrícola en ${sector}.`;
            window.open(`https://wa.me/${TELEFONO_WHATSAPP}?text=${encodeURIComponent(msg)}`, '_blank');
        });
    }

    if (formSolicitudWeb) {
        formSolicitudWeb.addEventListener('submit', async (e) => {
            e.preventDefault();
            const cliente = document.getElementById('web-cliente').value.trim();
            const telefono = document.getElementById('web-telefono').value.trim();
            const ubicacion = document.getElementById('web-ubicacion').value.trim();
            const servicio = document.getElementById('web-servicio').value;
            const cantidad = parseFloat(document.getElementById('web-cantidad').value) || 10;
            const email = document.getElementById('web-email').value.trim();
            const detalles = document.getElementById('web-detalles').value.trim();

            const optSel = selectWebServicio ? selectWebServicio.options[selectWebServicio.selectedIndex] : null;
            const tarifaEstimada = optSel ? (parseInt(optSel.getAttribute('data-tarifa')) || 50000) : 50000;
            const unidadEstimada = optSel ? (optSel.getAttribute('data-unidad') || 'Hectáreas') : 'Hectáreas';

            try {
                const res = await fetch(`${API_URL}/cotizaciones`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        cliente_nombre: cliente,
                        cliente_telefono: telefono,
                        cliente_email: email,
                        ubicacion: ubicacion,
                        servicio_id: servicio,
                        cantidad: cantidad,
                        unidad: unidadEstimada,
                        precio_unitario: tarifaEstimada,
                        detalles: detalles || 'Solicitud generada desde el formulario de la página web'
                    })
                });
                const data = await res.json();
                if (data.ok) {
                    msgSolicitudWeb.style.display = 'block';
                    msgSolicitudWeb.innerHTML = `
                        <div style="background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; padding: 15px; border-radius: 8px;">
                            <i class="fa-solid fa-circle-check fa-lg"></i> <strong>¡Solicitud Registrada con Éxito!</strong><br>
                            Se ha generado tu folio <strong>${escapeHtml(data.folio)}</strong> en nuestro sistema SIGAM.<br>
                            Un operador técnico te contactará a la brevedad.
                        </div>
                    `;
                    formSolicitudWeb.reset();
                } else {
                    throw new Error(data.error || 'Error al enviar');
                }
            } catch (err) {
                msgSolicitudWeb.style.display = 'block';
                msgSolicitudWeb.innerHTML = `<div style="color: #b91c1c; padding: 10px;"><i class="fa-solid fa-circle-exclamation"></i> Error al registrar: ${escapeHtml(err.message)}</div>`;
            }
        });
    }
});
