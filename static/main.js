let equipoSeleccionado = "";
let mesActivoGlobal = {
    'novedades': 'Enero',
    'adicionales-sj': 'Enero',
    'adicionales-noa': 'Enero',
    'adicionales-ban': 'Enero',
    'proyectado': 'Enero'
};

const MESES = [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

// Enlaces oficiales de Canva por equipo
const CANVA_URLS = {
    "NATURGY ENERGIA SAN JUAN": "https://www.canva.com/design/DAHXwZUnr0k/JvD_ZzvuYPamtZx-xmNVXA/view?embed",
    "NATURGY BAN CAU": "https://www.canva.com/design/DAHXvwwRNs8/HhYMcTWKdey1NQEEBDMCsA/view?embed",
    "NATURGY NOA CAU": "https://www.canva.com/design/DAHXwQ2dCFQ/tFmXhbv0Zhq2woI_AlnmkA/view?embed"
};

// ==========================================
// 1. GESTIÓN DE NÓMINA DINÁMICA
// ==========================================
function cargarNomina() {
    const container = document.getElementById("nomina-container");
    if (!container) return;

    container.innerHTML = "<p>Cargando nómina de personal...</p>";

    fetch("/get_nomina/" + encodeURIComponent(equipoSeleccionado))
    .then(response => response.json())
    .then(data => {
        if (data.success && data.data && data.data.length > 0) {
            renderizarTablaNomina(container, data.data);
        } else {
            container.innerHTML = "<p class='text-muted'>No se encontraron registros de nómina para este equipo.</p>";
        }
    })
    .catch(err => {
        console.error("Error al obtener la nómina desde el servidor:", err);
        container.innerHTML = "<p class='text-danger'>Error de comunicación al consultar la nómina con el servidor.</p>";
    });
}

function renderizarTablaNomina(container, listaData) {
    let html = `
        <table class="table table-striped table-bordered align-middle">
            <thead class="table-dark">
                <tr>
                    <th>Legajo</th>
                    <th>Nombre y Apellido</th>
                    <th>Líder Asignado</th>
                    <th>Turno</th>
                </tr>
            </thead>
            <tbody>`;

    listaData.forEach(item => {
        html += `
            <tr>
                <td><strong>${item.legajo || '---'}</strong></td>
                <td>${item.nombre || '---'}</td>
                <td>${item.lider || '---'}</td>
                <td><span class="badge bg-primary">${item.turno || '---'}</span></td>
            </tr>`;
    });

    html += `</tbody></table>`;
    container.innerHTML = html;
}

// ==========================================
// 2. NAVEGACIÓN Y PESTAÑAS
// ==========================================
function cambiarPestana(nombrePestana, event) {
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));

    const tabTarget = document.getElementById('tab-' + nombrePestana);
    if (tabTarget) {
        tabTarget.classList.add('active');
    }

    if (event && event.currentTarget) {
        event.currentTarget.classList.add('active');
    }

    if (nombrePestana === 'nomina') {
        const teamDisplay = document.getElementById("team-display");
        const equipoActual = (teamDisplay && teamDisplay.innerText.trim() !== "---") 
            ? teamDisplay.innerText.trim() 
            : equipoSeleccionado;

        if (equipoActual && equipoActual !== "---") {
            cargarNomina(equipoActual);
        }
    } else if (nombrePestana === 'contactos') {
        renderizarContactos();
    } else if (['novedades', 'adicionales-sj', 'adicionales-noa', 'adicionales-ban', 'proyectado'].includes(nombrePestana)) {
        inicializarSubpestanasMes(nombrePestana);
    }
}

function cambiarSubpestanaCalidad(subpestana, event) {
    document.querySelectorAll('#tab-calidad .subtab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('#tab-calidad .subtab-content').forEach(content => content.classList.remove('active'));

    const subtabTarget = document.getElementById('subtab-calidad-' + subpestana);
    if (subtabTarget) {
        subtabTarget.classList.add('active');
    }

    if (event && event.currentTarget) {
        event.currentTarget.classList.add('active');
    }
}

// ==========================================
// 3. AUTENTICACIÓN Y CONTROL DE VISTAS LÍDER VS EQUIPO
// ==========================================
function abrirLogin(nombreEquipo) {
    equipoSeleccionado = nombreEquipo;

    const teamDisplay = document.getElementById("team-display");
    if (teamDisplay) {
        teamDisplay.innerText = nombreEquipo;
    }

    document.getElementById("modalTitle").innerText = "Acceso a " + nombreEquipo;
    document.getElementById("loginModal").style.display = "block";
    document.getElementById("usuario").focus();
}

function cerrarLogin() {
    document.getElementById("loginModal").style.display = "none";
    document.getElementById("usuario").value = "";
    document.getElementById("password").value = "";
}

function actualizarPanelesLider(rol) {
    // Normalizar a minúsculas para evaluar correctamente "lider", "LIDER" o "Líder"
    const esLider = rol && rol.toLowerCase().includes("lider");

    // Ocultar pestañas operativas en el Panel de Líderes
    const pestañasEquipo = document.querySelectorAll('.tab-equipo-only');
    pestañasEquipo.forEach(btn => {
        btn.style.display = esLider ? "none" : "inline-block";
    });

    // Mostrar pestañas exclusivas del Panel de Líderes
    const pestañasLider = document.querySelectorAll('.btn-lider-only');
    pestañasLider.forEach(btn => {
        btn.style.display = esLider ? "inline-block" : "none";
    });

    // Paneles internos de carga para líderes
    const panelesLider = [
        document.getElementById("leader-panel"),
        document.getElementById("leader-panel-calidad-resumen"),
        document.getElementById("leader-panel-calidad-detalle")
    ];

    panelesLider.forEach(panel => {
        if (panel) panel.style.display = esLider ? "block" : "none";
    });
}

function validarAcceso(event) {
    event.preventDefault();

    const usuarioInput = document.getElementById("usuario").value.trim();
    const passwordInput = document.getElementById("password").value.trim();

    fetch("/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            usuario: usuarioInput,
            password: passwordInput,
            equipo: equipoSeleccionado
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            cerrarLogin();

            document.getElementById("equipo-section").style.display = "none";
            document.getElementById("dashboard-section").style.display = "block";

            document.getElementById("user-display").innerText = data.usuario;
            document.getElementById("team-display").innerText = data.equipo;
            document.getElementById("role-display").innerText = data.rol.toUpperCase();

            // Configurar vistas según el rol
            actualizarPanelesLider(data.rol);

            if (data.rol === "lider") {
                // Para el Panel de Líderes, la primera pestaña por defecto es 'contactos'
                const firstLiderTabBtn = document.getElementById('btn-tab-contactos');
                cambiarPestana('contactos', { currentTarget: firstLiderTabBtn });
            } else {
                // Para Equipos Operativos, la primera pestaña por defecto es 'nomina'
                const firstTabBtn = document.getElementById('btn-tab-nomina');
                cambiarPestana('nomina', { currentTarget: firstTabBtn });
                cargarNomina(data.equipo);
            }

            cargarReporte();
            cargarInfoCampana(data.equipo);
            renderizarContactos();
        } else {
            alert("❌ Error: " + data.message);
        }
    })
    .catch(error => {
        console.error("Error al validar acceso:", error);
        alert("❌ Error de comunicación con el servidor.");
    });
}

function cerrarSesion() {
    fetch("/logout", { method: "POST" })
    .then(() => {
        document.getElementById("dashboard-section").style.display = "none";
        document.getElementById("equipo-section").style.display = "flex";
        alert("Sesión cerrada correctamente.");
    })
    .catch(error => {
        console.error("Error al cerrar sesión:", error);
        document.getElementById("dashboard-section").style.display = "none";
        document.getElementById("equipo-section").style.display = "flex";
    });
}

// ==========================================
// 4. SUBPESTAÑAS POR MES Y TABLAS DINÁMICAS CON EDICIÓN
// ==========================================
function inicializarSubpestanasMes(modulo) {
    const contenedor = document.getElementById(`meses-${modulo}`);
    if (!contenedor) return;

    contenedor.innerHTML = "";
    MESES.forEach(mes => {
        const btn = document.createElement("button");
        btn.className = `subtab-btn ${mesActivoGlobal[modulo] === mes ? 'active' : ''}`;
        btn.innerText = mes;
        btn.onclick = (e) => cambiarMes(modulo, mes, e);
        contenedor.appendChild(btn);
    });

    if (!document.getElementById(`body-${modulo}`).hasChildNodes()) {
        agregarFilaModulo(modulo);
    }
}

function cambiarMes(modulo, mes, event) {
    mesActivoGlobal[modulo] = mes;
    const parentContainer = document.getElementById(`meses-${modulo}`);
    if (parentContainer) {
        parentContainer.querySelectorAll('.subtab-btn').forEach(btn => btn.classList.remove('active'));
    }
    if (event && event.currentTarget) {
        event.currentTarget.classList.add('active');
    }
}

function agregarFilaModulo(modulo, data = {}) {
    const tbody = document.getElementById(`body-${modulo}`);
    if (!tbody) return;

    const hoy = new Date().toISOString().split('T');
    const liderActual = document.getElementById("user-display")?.innerText || "Líder";
    const tr = document.createElement("tr");

    if (modulo === 'novedades') {
        tr.innerHTML = `
            <td><input type="date" class="form-control form-control-sm" value="${data.fecha || hoy}"></td>
            <td><input type="text" class="form-control form-control-sm" value="${data.jornada || ''}" placeholder="Ej: 08:00 a 16:00"></td>
            <td><input type="text" class="form-control form-control-sm" value="${data.lider || liderActual}" readonly></td>
            <td><input type="text" class="form-control form-control-sm" value="${data.novedades || ''}" placeholder="Escribir novedad..."></td>
            <td><input type="text" class="form-control form-control-sm" value="${data.obs || ''}" placeholder="Observaciones..."></td>
            <td class="text-center">
                <button class="btn btn-sm btn-outline-primary me-1" onclick="alternarEdicionFila(this)">✏️ Editar</button>
                <button class="btn btn-sm btn-danger" onclick="this.closest('tr').remove()">Eliminar</button>
            </td>
        `;
    } else if (['adicionales-sj', 'adicionales-noa', 'adicionales-ban'].includes(modulo)) {
        tr.innerHTML = `
            <td><input type="date" class="form-control form-control-sm" value="${data.fecha || hoy}"></td>
            <td><input type="number" class="form-control form-control-sm" value="${data.horas || 2}" min="1" max="12"></td>
            <td><input type="text" class="form-control form-control-sm" value="${data.asesor || ''}" placeholder="Nombre Asesor"></td>
            <td><input type="text" class="form-control form-control-sm" value="${data.motivo || ''}" placeholder="Motivo / Tarea realizada"></td>
            <td><input type="text" class="form-control form-control-sm" value="${data.lider || liderActual}" readonly></td>
            <td class="text-center">
                <button class="btn btn-sm btn-outline-primary me-1" onclick="alternarEdicionFila(this)">✏️ Editar</button>
                <button class="btn btn-sm btn-danger" onclick="this.closest('tr').remove()">Eliminar</button>
            </td>
        `;
    } else if (modulo === 'proyectado') {
        tr.innerHTML = `
            <td><input type="text" class="form-control form-control-sm" value="${data.equipo || 'NATURGY BAN CAU'}" placeholder="Equipo"></td>
            <td><input type="number" class="form-control form-control-sm" value="${data.proyectadas || 160}" min="0"></td>
            <td><input type="number" class="form-control form-control-sm" value="${data.reales || 158}" min="0"></td>
            <td><input type="text" class="form-control form-control-sm" value="${data.desviacion || '-2 hs'}" placeholder="Desviación"></td>
            <td><input type="text" class="form-control form-control-sm" value="${data.obs || ''}" placeholder="Observaciones..."></td>
            <td class="text-center">
                <button class="btn btn-sm btn-outline-primary me-1" onclick="alternarEdicionFila(this)">✏️ Editar</button>
                <button class="btn btn-sm btn-danger" onclick="this.closest('tr').remove()">Eliminar</button>
            </td>
        `;
    }

    tbody.prepend(tr);
}

function alternarEdicionFila(btn) {
    const tr = btn.closest('tr');
    const inputs = tr.querySelectorAll('input, select');
    const estaEditando = btn.innerText.includes('Guardar');

    if (estaEditando) {
        inputs.forEach(input => {
            if (!input.hasAttribute('readonly')) {
                input.setAttribute('disabled', 'disabled');
            }
        });
        btn.innerText = '✏️ Editar';
        btn.className = 'btn btn-sm btn-outline-primary me-1';
    } else {
        inputs.forEach(input => input.removeAttribute('disabled'));
        btn.innerText = '💾 Guardar';
        btn.className = 'btn btn-sm btn-success me-1';
    }
}

// ==========================================
// 5. MÓDULOS DE REPORTES Y CALIDAD
// ==========================================
function cargarInfoCampana(equipo) {
    const container = document.getElementById("canva-container");
    const title = document.getElementById("campana-title");
    if (!container || !title) return;
    
    const urlCanva = CANVA_URLS[equipo] || CANVA_URLS["NATURGY BAN CAU"];
    title.innerText = "📢 Información de Campaña - " + equipo;
    
    container.innerHTML = `
        <div class="canva-responsive-wrapper">
            <iframe loading="lazy" src="${urlCanva}" allowfullscreen="allowfullscreen" allow="fullscreen"></iframe>
        </div>
    `;
}

function cargarReporte() {
    const tableContainer = document.getElementById("table-container");
    if (!tableContainer) return;

    tableContainer.innerHTML = "<p>Cargando información de logueos del equipo...</p>";

    fetch("/obtener_reporte")
    .then(response => response.json())
    .then(data => {
        if (data.success && data.html_tabla) {
            tableContainer.innerHTML = data.html_tabla;
        } else {
            tableContainer.innerHTML = `<p>${data.message || "No hay reportes cargados aún para este equipo."}</p>`;
        }
    })
    .catch(error => {
        console.error("Error al obtener el reporte:", error);
        tableContainer.innerHTML = "<p>Ocurrió un error al cargar la información.</p>";
    });
}

function subirArchivo() {
    const fileInput = document.getElementById('excelFile');
    const tableContainer = document.getElementById('table-container');

    if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
        alert("Por favor, selecciona un archivo de logueo antes de presionar Subir Reporte.");
        return;
    }

    const formData = new FormData();
    formData.append('file', fileInput.files);

    tableContainer.innerHTML = '<p class="text-muted">Procesando y actualizando logueos...</p>';

    fetch('/upload_logueo', {
        method: 'POST',
        body: formData
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            tableContainer.innerHTML = data.html_tabla;
            alert(data.message);
            fileInput.value = '';
        } else {
            tableContainer.innerHTML = `<p class="text-danger">Aviso: ${data.message}</p>`;
            alert("No se pudo procesar: " + data.message);
        }
    })
    .catch(error => {
        console.error("Error en la petición:", error);
        tableContainer.innerHTML = '<p class="text-danger">Error de comunicación con el servidor.</p>';
    });
}

function subirArchivoCalidadResumen() {
    const fileInput = document.getElementById("excelCalidadResumenFile");

    if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
        alert("⚠️ Por favor selecciona un archivo Excel para el Resumen de Calidad.");
        return;
    }

    const formData = new FormData();
    formData.append("file", fileInput.files);

    fetch("/upload_calidad_resumen", {
        method: "POST",
        body: formData
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            alert("✅ " + data.message);
            fileInput.value = "";
            const container = document.getElementById("table-calidad-resumen-container");
            if (container && data.html_tabla) {
                container.innerHTML = data.html_tabla;
            }
        } else {
            alert("❌ Error: " + data.message);
        }
    })
    .catch(error => {
        console.error("Error al subir planilla resumen:", error);
        alert("❌ Error en la comunicación con el servidor.");
    });
}

function subirArchivoCalidadDetalle() {
    const fileInput = document.getElementById("excelCalidadDetalleFile");

    if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
        alert("⚠️ Por favor selecciona un archivo Excel para el Detalle de Calidad.");
        return;
    }

    const formData = new FormData();
    formData.append("file", fileInput.files);

    fetch("/upload_calidad_resumen", {
        method: "POST",
        body: formData
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            alert("✅ " + data.message);
            fileInput.value = "";
            const container = document.getElementById("table-calidad-detalle-container");
            if (container && data.html_tabla) {
                container.innerHTML = data.html_tabla;
            }
        } else {
            alert("❌ Error: " + data.message);
        }
    })
    .catch(error => {
        console.error("Error al subir planilla detalle:", error);
        alert("❌ Error en la comunicación con el servidor.");
    });
}

// ==========================================
// 6. DIRECTORIO DE CONTACTOS (EXCLUSIVO PARA LÍDERES)
// ==========================================
const DATOS_CONTACTOS = {
    noa: {
        titulo: "Jefes de Guardia NOA",
        etiqueta: "Guardias Operativas",
        colorEtiqueta: "#1976d2",
        bgEtiqueta: "#e3f2fd",
        border: "#003366",
        items: [
            { texto: "calisaya@naturgy.com.ar", tipo: "email" },
            { texto: "coronelc@naturgy.com.ar", tipo: "email" },
            { texto: "grilloj@naturgy.com.ar", tipo: "email" },
            { texto: "taboadaf@naturgy.com.ar", tipo: "email" },
            { texto: "caboth@naturgy.com.ar", tipo: "email" },
            { texto: "urgencias_noa@naturgy.com.ar", tipo: "email" }
        ]
    },
    ban: {
        titulo: "Jefes de Guardia BAN",
        etiqueta: "Guardias Operativas",
        colorEtiqueta: "#1976d2",
        bgEtiqueta: "#e3f2fd",
        border: "#003366",
        items: [
            { texto: "urgencias@naturgy.com.ar", tipo: "email" },
            { texto: "cvuga@naturgy.com.ar", tipo: "email" },
            { texto: "rnetto@naturgy.com.ar", tipo: "email" },
            { texto: "elongo@naturgy.com.ar", tipo: "email" },
            { texto: "jperalta@naturgy.com.ar", tipo: "email" },
            { texto: "rnbrizuela@naturgy.com.ar", tipo: "email" },
            { texto: "federicoedorna@naturgy.com.ar", tipo: "email" },
            { texto: "dcasina@naturgy.com.ar", tipo: "email" }
        ]
    },
    sanjuan: {
        titulo: "Naturgy San Juan",
        etiqueta: "Operación San Juan",
        colorEtiqueta: "#388e3c",
        bgEtiqueta: "#e8f5e9",
        border: "#388e3c",
        items: [
            { texto: "mesadeayuda@naturgy.com.ar", tipo: "email" },
            { texto: "jinfante@naturgy.com.ar", tipo: "email" },
            { texto: "volarte@naturgy.com.ar", tipo: "email" },
            { texto: "lpuebla@naturgy.com.ar", tipo: "email" },
            { texto: "cmarchetti@naturgy.com.ar", tipo: "email" },
            { texto: "lrodrigo@naturgy.com.ar", tipo: "email" },
            { texto: "TLNaturgyBA@cat-technologies.com", tipo: "email" }
        ]
    },
    cortes: {
        titulo: "Corte Luz / Caídas Internet",
        etiqueta: "Infraestructura & Red",
        colorEtiqueta: "#d32f2f",
        bgEtiqueta: "#ffebee",
        border: "#d32f2f",
        items: [
            { texto: "irissi@cat-technologies.com", tipo: "email" },
            { texto: "networking@cat-technologies.com", tipo: "email" },
            { texto: "pdesimone@cat-technologies.com", tipo: "email" },
            { texto: "TKHELPDESKBA@cat-technologies.com", tipo: "email" },
            { texto: "TLNaturgyBA@cat-technologies.com", tipo: "email" }
        ]
    },
    cyt: {
        titulo: "CYT-ORION",
        etiqueta: "Comunicaciones CYT",
        colorEtiqueta: "#f57c00",
        bgEtiqueta: "#fff3e0",
        border: "#f57c00",
        items: [
            { texto: "servicio@cytcomunicaciones.com.ar", tipo: "email" },
            { texto: "comunicaciones@naturgy.com.ar", tipo: "email" },
            { texto: "TLNaturgyBA@cat-technologies.com", tipo: "email" },
            { texto: "cmarchetti@naturgy.com.ar", tipo: "email" }
        ]
    },
    soporte_mesas: {
        titulo: "Mesa CC / Mesa de Ayuda & BI",
        etiqueta: "Soporte Especial",
        colorEtiqueta: "#7b1fa2",
        bgEtiqueta: "#f3e5f5",
        border: "#7b1fa2",
        items: [
            { texto: "Mesa de Ayuda Naturgy (después 18 hs): 11 5511-7656 (Luis González)", tipo: "tel", valor: "1155117656" },
            { texto: "Incidencias tablero BI: Nuevo incidente", tipo: "info" }
        ]
    }
};

function renderizarContactos() {
    const contenedor = document.getElementById("contenedor-contactos");
    if (!contenedor) return;

    contenedor.innerHTML = "";

    Object.keys(DATOS_CONTACTOS).forEach(key => {
        const grupo = DATOS_CONTACTOS[key];

        let listaItemsHtml = "";
        grupo.items.forEach(item => {
            if (item.tipo === "email") {
                listaItemsHtml += `
                    <div style="margin-bottom: 6px;">
                        <a href="mailto:${item.texto}" style="color: #003366; font-weight: bold; font-size: 0.9em; text-decoration: underline;">
                            ✉️ ${item.texto}
                        </a>
                    </div>`;
            } else if (item.tipo === "tel") {
                listaItemsHtml += `
                    <div style="margin-bottom: 6px;">
                        <a href="tel:${item.valor}" style="color: #2e7d32; font-weight: bold; font-size: 0.9em; text-decoration: underline;">
                            📞 ${item.texto}
                        </a>
                    </div>`;
            } else {
                listaItemsHtml += `
                    <div style="margin-bottom: 6px; color: #333; font-weight: bold; font-size: 0.9em;">
                        📌 ${item.texto}
                    </div>`;
            }
        });

        const cardHtml = `
            <div class="card-glosario" style="background: #ffffff; border-left: 5px solid ${grupo.border}; border-radius: 8px; padding: 18px; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                    <h5 style="color: #003366; font-weight: bold; font-size: 1.05em; margin: 0;">${grupo.titulo}</h5>
                    <span style="font-size: 0.75em; font-weight: bold; color: ${grupo.colorEtiqueta}; background: ${grupo.bgEtiqueta}; padding: 3px 8px; border-radius: 4px;">${grupo.etiqueta}</span>
                </div>
                <div style="display: flex; flex-direction: column; gap: 4px;">
                    ${listaItemsHtml}
                </div>
            </div>
        `;

        contenedor.innerHTML += cardHtml;
    });
}

// ==========================================
// 7. EVENTOS Y MODO OSCURO
// ==========================================
function aplicarTema(esOscuro) {
    const themeText = document.getElementById("theme-toggle-text");

    if (esOscuro) {
        document.body.classList.add("dark-mode");
        if (themeText) themeText.innerText = "Modo Claro";
        localStorage.setItem("naturgy_theme", "dark");
    } else {
        document.body.classList.remove("dark-mode");
        if (themeText) themeText.innerText = "Modo Oscuro";
        localStorage.setItem("naturgy_theme", "light");
    }
}

function toggleDarkMode() {
    const esOscuroActual = document.body.classList.contains("dark-mode");
    aplicarTema(!esOscuroActual);
}

document.addEventListener("DOMContentLoaded", () => {
    const temaGuardado = localStorage.getItem("naturgy_theme");
    aplicarTema(temaGuardado === "dark");
    renderizarContactos();
});