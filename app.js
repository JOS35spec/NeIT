
let favoritos = [];
let carrito = [];
let misCompras = [];
let tipoActual = "todos";
let servicioSeleccionado = null;
let citasAgendadas = [];
let imagenesSeleccionadas = [];
let publicacionActual = null;
let imagenDetalleActual = 0;
let planSeleccionado = localStorage.getItem("novaMarketPlanVendedor") || null;
let operacionPagoPendiente = null;

/* =====================================
   FUNCIONES GENERALES
===================================== */
function escaparHTML(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, caracter => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[caracter]);
}

function formatoPrecio(precio) {
    return Number(precio).toLocaleString("es-MX", { style: "currency", currency: "MXN" });
}

function obtenerImagen(publicacion) {
    return publicacion.imagenes?.[0] || publicacion.imagen ||
        "https://placehold.co/400x300/121936/A995FF?text=NOVA+MARKET";
}

function obtenerImagenes(publicacion) {
    const lista = publicacion.imagenes?.length ? publicacion.imagenes : [obtenerImagen(publicacion)];
    return [...new Set(lista.filter(Boolean))].slice(0, 5);
}

function obtenerPublicacion(id) {
    return publicaciones.find(publicacion => publicacion.id === Number(id));
}

/* =====================================
   CAMBIAR DE APARTADO
===================================== */
function mostrar(id) {
    document.querySelectorAll(".apartado").forEach(apartado => apartado.classList.remove("activo"));
    const seleccionado = document.getElementById(id);
    if (!seleccionado) return;
    seleccionado.classList.add("activo");

    if (id === "inicio") mostrarPublicaciones(publicaciones, "contenedor-productos");
    if (id === "catalogo") mostrarCatalogo();
    if (id === "favoritos") mostrarFavoritos();
    if (id === "carrito") mostrarCarrito();
    if (id === "perfil") mostrarPerfil();
    if (id === "vender") renderizarPlanesPublicacion();
    window.scrollTo({ top: 0, behavior: "smooth" });
}

function regresarCatalogo() {
    publicacionActual = null;
    mostrar("catalogo");
}

/* =====================================
   MOSTRAR PUBLICACIONES
===================================== */
function mostrarPublicaciones(lista, contenedor) {
    const elemento = document.getElementById(contenedor);
    if (!elemento) return;
    elemento.innerHTML = "";

    if (!lista.length) {
        elemento.innerHTML = `<div class="mensaje-vacio">No hay publicaciones disponibles.</div>`;
        return;
    }

    const listaOrdenada = [...lista].sort((a, b) => {
        const prioridadA = a.plan === "premium" ? 1 : 0;
        const prioridadB = b.plan === "premium" ? 1 : 0;
        return prioridadB - prioridadA;
    });

    listaOrdenada.forEach(publicacion => {
        const tarjeta = document.createElement("article");
        tarjeta.className = `tarjeta tarjeta-interactiva ${publicacion.plan === "premium" ? "tarjeta-premium" : ""}`;
        tarjeta.setAttribute("role", "button");
        tarjeta.setAttribute("tabindex", "0");
        tarjeta.setAttribute("aria-label", `Ver detalle de ${publicacion.nombre}`);
        tarjeta.addEventListener("click", () => abrirDetalle(publicacion.id));
        tarjeta.addEventListener("keydown", evento => {
            if (evento.target === tarjeta && (evento.key === "Enter" || evento.key === " ")) {
                evento.preventDefault(); abrirDetalle(publicacion.id);
            }
        });

        const esFavorito = favoritos.includes(publicacion.id);
        let informacionExtra = "";
        let botones = "";

        if (publicacion.vendedor) informacionExtra += `<p><strong>Vendedor:</strong> ${escaparHTML(publicacion.vendedor)}</p>`;

        if (publicacion.tipo === "servicio") {
            informacionExtra += `
                <p><strong>Modalidad:</strong> ${escaparHTML(publicacion.modalidad || "No especificada")}</p>
                <p><strong>Ubicación:</strong> ${escaparHTML(publicacion.ubicacion || "No especificada")}</p>
                <p><strong>Horario:</strong> ${escaparHTML(publicacion.horarios || "Consultar")}</p>`;
            botones = `<button class="boton-principal" onclick="event.stopPropagation(); solicitarCita(${publicacion.id})">Agendar cita</button>`;
        } else {
            informacionExtra += `<p><strong>Disponibilidad:</strong> ${Number(publicacion.disponibilidad) || 0} unidades</p>`;
            botones = `
                <button class="boton-principal" onclick="event.stopPropagation(); agregarCarrito(${publicacion.id})">Agregar al carrito</button>
                <button class="boton-secundario" onclick="event.stopPropagation(); comprar(${publicacion.id})">Comprar ahora</button>`;
        }

        tarjeta.innerHTML = `
            <img src="${escaparHTML(obtenerImagen(publicacion))}" alt="${escaparHTML(publicacion.nombre)}"
                 class="imagen-publicacion" onerror="this.src='https://placehold.co/400x300/121936/A995FF?text=NOVA+MARKET'">
            <div class="informacion">
                <div class="etiquetas-publicacion"><span class="tipo-publicacion">${publicacion.tipo === "producto" ? "Producto" : "Servicio"}</span>${publicacion.plan === "premium" ? '<span class="etiqueta-premium">✦ PREMIUM</span>' : ""}</div>
                <h3>${escaparHTML(publicacion.nombre)}</h3>
                <p>${escaparHTML(publicacion.descripcion)}</p>
                ${informacionExtra}
                <div class="precio">${formatoPrecio(publicacion.precio)}</div>
                <div class="acciones">
                    ${botones}
                    <button class="corazon" onclick="event.stopPropagation(); cambiarFavorito(${publicacion.id})" title="Agregar a favoritos" aria-label="Agregar a favoritos">${esFavorito ? "♥" : "♡"}</button>
                </div>
                <small class="texto-ver-detalle">Selecciona la publicación para ver sus detalles</small>
            </div>`;
        elemento.appendChild(tarjeta);
    });
}

/* =====================================
   DETALLE INDIVIDUAL DE PUBLICACIÓN
===================================== */
function abrirDetalle(id) {
    const publicacion = obtenerPublicacion(id);
    if (!publicacion) return;
    publicacionActual = publicacion;
    imagenDetalleActual = 0;
    renderizarDetalle();
    mostrar("detalle-publicacion");
}

function renderizarDetalle() {
    const contenedor = document.getElementById("contenido-detalle");
    if (!contenedor || !publicacionActual) return;

    const p = publicacionActual;
    const imagenes = obtenerImagenes(p);
    const esProducto = p.tipo === "producto";
    const esFavorito = favoritos.includes(p.id);

    let informacionTipo = "";
    let acciones = "";
    let especificaciones = "";

    if (esProducto) {
        const lista = p.especificaciones || [];
        especificaciones = lista.length
            ? `<div class="detalle-bloque"><h3>Especificaciones</h3><ul class="detalle-lista">${lista.map(item => `<li>${escaparHTML(item)}</li>`).join("")}</ul></div>`
            : `<div class="detalle-bloque"><h3>Especificaciones</h3><p>No se agregaron especificaciones.</p></div>`;
        informacionTipo = `<div class="detalle-dato"><strong>Disponibilidad</strong><span>${Number(p.disponibilidad) || 0} unidades</span></div>`;
        acciones = `
            <button class="boton-principal" onclick="agregarCarrito(${p.id})" ${Number(p.disponibilidad) <= 0 ? "disabled" : ""}>Agregar al carrito</button>
            <button class="boton-secundario" onclick="comprar(${p.id})" ${Number(p.disponibilidad) <= 0 ? "disabled" : ""}>Comprar ahora</button>`;
    } else {
        informacionTipo = `
            <div class="detalle-dato"><strong>Modalidad</strong><span>${escaparHTML(p.modalidad || "No especificada")}</span></div>
            <div class="detalle-dato"><strong>Ubicación</strong><span>${escaparHTML(p.ubicacion || "No especificada")}</span></div>
            <div class="detalle-dato"><strong>Horario de atención</strong><span>${escaparHTML(p.horarios || "Consultar")}</span></div>`;
        especificaciones = `<div class="detalle-bloque"><h3>Agenda disponible</h3><p>Selecciona una fecha para consultar los horarios disponibles y solicitar una cita.</p></div>`;
        acciones = `<button class="boton-principal" onclick="solicitarCita(${p.id})">Agendar cita</button>`;
    }

    const relacionados = publicaciones.filter(item => item.id !== p.id && item.tipo === p.tipo)
        .sort((a, b) => (b.plan === "premium") - (a.plan === "premium")).slice(0, 3);
    const htmlRelacionados = relacionados.length ? `
        <section class="detalle-relacionados">
            <h2>Publicaciones relacionadas</h2>
            <div class="relacionados-lista">
                ${relacionados.map(item => `
                    <button class="relacionado-item" onclick="abrirDetalle(${item.id})">
                        <img src="${escaparHTML(obtenerImagen(item))}" alt="${escaparHTML(item.nombre)}">
                        <span>${escaparHTML(item.nombre)}</span>
                        <strong>${formatoPrecio(item.precio)}</strong>
                    </button>`).join("")}
            </div>
        </section>` : "";

    contenedor.innerHTML = `
        <div class="detalle-encabezado">
            <span class="tipo-publicacion">${esProducto ? "Producto" : "Servicio"}</span>
            <h1>${escaparHTML(p.nombre)}</h1>
            <p>Publicado por <strong>${escaparHTML(p.vendedor || "Vendedor no especificado")}</strong></p>
        </div>
        <div class="detalle-contenedor">
            <div class="detalle-galeria">
                <div class="detalle-imagen-principal">
                    <img id="imagen-detalle-principal" src="${escaparHTML(imagenes[imagenDetalleActual])}" alt="${escaparHTML(p.nombre)}">
                </div>
                <div class="detalle-miniaturas">
                    ${imagenes.map((imagen, indice) => `
                        <button class="miniatura ${indice === imagenDetalleActual ? "seleccionada" : ""}" onclick="cambiarImagenDetalle(${indice})" aria-label="Ver imagen ${indice + 1}">
                            <img src="${escaparHTML(imagen)}" alt="Miniatura ${indice + 1}">
                        </button>`).join("")}
                </div>
                <p class="contador-galeria">Imagen ${imagenDetalleActual + 1} de ${imagenes.length}</p>
            </div>
            <div class="detalle-informacion">
                <div class="detalle-precio">${formatoPrecio(p.precio)}</div>
                <p class="detalle-descripcion">${escaparHTML(p.descripcion)}</p>
                <div class="detalle-datos">
                    <div class="detalle-dato"><strong>Vendedor</strong><span>${escaparHTML(p.vendedor || "No especificado")}</span></div>
                    ${informacionTipo}
                </div>
                ${especificaciones}
                <div class="detalle-botones">
                    ${acciones}
                    <button class="corazon detalle-favorito" onclick="cambiarFavorito(${p.id}); renderizarDetalle()" title="Agregar a favoritos">${esFavorito ? "♥" : "♡"} <span>${esFavorito ? "Guardado en favoritos" : "Agregar a favoritos"}</span></button>
                </div>
            </div>
        </div>
        ${htmlRelacionados}`;

    const imagenPrincipal = document.getElementById("imagen-detalle-principal");
    if (imagenPrincipal) imagenPrincipal.onerror = () => { imagenPrincipal.src = "https://placehold.co/600x450/121936/A995FF?text=NOVA+MARKET"; };
}

function cambiarImagenDetalle(indice) {
    if (!publicacionActual) return;
    const imagenes = obtenerImagenes(publicacionActual);
    if (indice < 0 || indice >= imagenes.length) return;
    imagenDetalleActual = indice;
    renderizarDetalle();
}

/* =====================================
   CATÁLOGO Y FILTROS
===================================== */
function mostrarCatalogo() {
    let lista = publicaciones;
    if (tipoActual !== "todos") lista = publicaciones.filter(publicacion => publicacion.tipo === tipoActual);
    mostrarPublicaciones(lista, "contenedor-catalogo");
}

function filtrarTipo(tipo) {
    tipoActual = tipo;
    document.querySelectorAll(".filtro").forEach(boton => boton.classList.remove("activo"));
    const indice = tipo === "todos" ? 0 : tipo === "producto" ? 1 : 2;
    const filtros = document.querySelectorAll(".filtro");
    if (filtros[indice]) filtros[indice].classList.add("activo");
    mostrarCatalogo();
}

/* =====================================
   FAVORITOS
===================================== */
function cambiarFavorito(id) {
    if (favoritos.includes(id)) favoritos = favoritos.filter(favorito => favorito !== id);
    else favoritos.push(id);
    actualizarContadores();

    if (document.getElementById("favoritos")?.classList.contains("activo")) mostrarFavoritos();
    if (document.getElementById("catalogo")?.classList.contains("activo")) mostrarCatalogo();
    if (document.getElementById("inicio")?.classList.contains("activo")) mostrarPublicaciones(publicaciones, "contenedor-productos");
}

function mostrarFavoritos() {
    mostrarPublicaciones(publicaciones.filter(publicacion => favoritos.includes(publicacion.id)), "contenedor-favoritos");
}

/* =====================================
   CARRITO Y COMPRAS
===================================== */
function agregarCarrito(id) {
    const producto = obtenerPublicacion(id);
    if (!producto || producto.tipo !== "producto") return;
    const cantidad = carrito.filter(item => item.id === id).length;
    if (cantidad >= Number(producto.disponibilidad)) { alert("No hay más unidades disponibles."); return; }
    carrito.push(producto);
    actualizarContadores();
    alert("Producto agregado al carrito.");
}

function mostrarCarrito() {
    const contenedor = document.getElementById("contenedor-carrito");
    if (!contenedor) return;
    contenedor.innerHTML = "";
    if (!carrito.length) { contenedor.innerHTML = `<div class="mensaje-vacio">Tu carrito está vacío.</div>`; return; }
    let total = 0;
    carrito.forEach((producto, indice) => {
        total += Number(producto.precio);
        const especificaciones = producto.especificaciones || [];
        const tarjeta = document.createElement("div");
        tarjeta.className = "contenedor-producto-carrito";
        tarjeta.innerHTML = `
            <img src="${escaparHTML(obtenerImagen(producto))}" class="imagen-carrito" alt="${escaparHTML(producto.nombre)}">
            <div class="datos-carrito">
                <h3>${escaparHTML(producto.nombre)}</h3>
                <p>${escaparHTML(producto.descripcion)}</p>
                <p><strong>Vendedor:</strong> ${escaparHTML(producto.vendedor || "No especificado")}</p>
                ${especificaciones.length ? `<h4>Especificaciones del producto</h4><ul class="lista-especificaciones">${especificaciones.map(item => `<li>${escaparHTML(item)}</li>`).join("")}</ul>` : ""}
                <div class="precio">${formatoPrecio(producto.precio)}</div>
                <button class="boton-eliminar" onclick="eliminarCarrito(${indice})">Eliminar</button>
            </div>`;
        contenedor.appendChild(tarjeta);
    });
    const resumen = document.createElement("div");
    resumen.className = "total-carrito";
    resumen.innerHTML = `<h3>Total: ${formatoPrecio(total)}</h3><button class="boton-principal" onclick="comprarCarrito()">Comprar todos los productos</button>`;
    contenedor.appendChild(resumen);
}

function eliminarCarrito(indice) { carrito.splice(indice, 1); actualizarContadores(); mostrarCarrito(); }

function abrirMenuPago(tipo, id = null) {
    let total = 0;
    let descripcion = "";

    if (tipo === "producto") {
        const producto = obtenerPublicacion(id);
        if (!producto || producto.tipo !== "producto") return;
        if (producto.disponibilidad <= 0) { alert("Este producto no tiene existencias."); return; }
        operacionPagoPendiente = { tipo: "producto", id: producto.id };
        total = Number(producto.precio);
        descripcion = `Compra de: ${producto.nombre}`;
    } else if (tipo === "carrito") {
        if (!carrito.length) { alert("Tu carrito está vacío."); return; }
        const cantidades = {};
        carrito.forEach(producto => cantidades[producto.id] = (cantidades[producto.id] || 0) + 1);
        for (const productoId in cantidades) {
            const producto = obtenerPublicacion(productoId);
            if (!producto || producto.disponibilidad < cantidades[productoId]) {
                alert(`No hay suficientes existencias de ${producto?.nombre || "un producto"}.`);
                return;
            }
        }
        operacionPagoPendiente = { tipo: "carrito" };
        total = carrito.reduce((suma, producto) => suma + Number(producto.precio), 0);
        descripcion = `${carrito.length} producto(s) en tu carrito`;
    } else if (tipo === "premium") {
        operacionPagoPendiente = { tipo: "premium" };
        descripcion = "Activación del plan Premium";
    }

    const modal = document.getElementById("modal-pago");
    const detalle = document.getElementById("detalle-pago");
    const totalElemento = document.getElementById("total-pago");
    const aviso = document.getElementById("aviso-pago");
    if (!modal || !detalle || !totalElemento || !aviso) return;

    detalle.textContent = descripcion;
    totalElemento.textContent = tipo === "premium" ? "Precio: ? (por definir)" : `Total: ${formatoPrecio(total)}`;
    const resumen = document.getElementById("resumen-pago-items");
    if (resumen) {
        if (tipo === "producto") {
            const producto = obtenerPublicacion(id);
            resumen.innerHTML = `<div class="resumen-pago-linea"><span>${escaparHTML(producto.nombre)}</span><strong>${formatoPrecio(producto.precio)}</strong></div>`;
        } else if (tipo === "carrito") {
            const agrupados = {};
            carrito.forEach(item => agrupados[item.id] = (agrupados[item.id] || 0) + 1);
            resumen.innerHTML = Object.entries(agrupados).map(([productoId, cantidad]) => {
                const item = obtenerPublicacion(productoId);
                return `<div class="resumen-pago-linea"><span>${escaparHTML(item.nombre)} <small>× ${cantidad}</small></span><strong>${formatoPrecio(item.precio * cantidad)}</strong></div>`;
            }).join("");
        } else {
            resumen.innerHTML = `<div class="resumen-pago-linea"><span>Plan Premium</span><strong>Por definir</strong></div>`;
        }
    }
    const selector = document.getElementById("metodo-pago");
    if (selector) selector.value = "";
    document.querySelectorAll(".opcion-metodo-pago").forEach(opcion => opcion.classList.remove("seleccionado"));
    const instrucciones = document.getElementById("informacion-metodo-pago");
    if (instrucciones) instrucciones.innerHTML = '<p>Selecciona una forma de pago para ver cómo funcionaría el proceso.</p>';
    const boton = document.getElementById("boton-confirmar-pago");
    if (boton) boton.disabled = true;
    modal.classList.add("activo");
}

function seleccionarMetodoPago(elemento, metodo) {
    const selector = document.getElementById("metodo-pago");
    if (selector) selector.value = metodo;
    document.querySelectorAll(".opcion-metodo-pago").forEach(opcion => opcion.classList.remove("seleccionado"));
    if (elemento) elemento.classList.add("seleccionado");

    const informacion = document.getElementById("informacion-metodo-pago");
    const boton = document.getElementById("boton-confirmar-pago");
    const instrucciones = {
        "Sucursal NOVA MARKET": "<strong>Pago en sucursal NOVA MARKET</strong><p>En una versión real, se mostraría la sucursal disponible, el horario de atención y un folio para presentar al llegar. Por ahora no se genera un folio válido.</p>",
        "OXXO": "<strong>Pago en tienda OXXO</strong><p>Una compra real mostraría una referencia y fecha límite para pagar en caja. Esta demostración no genera referencias ni recibos válidos.</p>",
        "Walmart": "<strong>Pago en Walmart</strong><p>En el sistema real se generaría una ficha con referencia e instrucciones para pagar en cajas participantes. Aquí solo se muestra el flujo de ejemplo.</p>",
        "Soriana": "<strong>Pago en Soriana</strong><p>Una integración real indicaría los pasos y la referencia de pago. No acudas a tienda con esta pantalla: no se ha generado ningún cobro.</p>",
        "Farmacias Guadalajara": "<strong>Pago en Farmacias Guadalajara</strong><p>El proceso real proporcionaría una referencia y vigencia. Esta versión no crea una referencia utilizable.</p>",
        "Tarjeta de crédito o débito": "<strong>Pago con tarjeta</strong><p>En una tienda real, el pago se realizaría en una pasarela segura externa. NOVA MARKET no solicita ni almacena números de tarjeta, CVV ni contraseñas en esta demostración.</p>"
    };
    if (informacion) informacion.innerHTML = instrucciones[metodo] || "";
    if (boton) boton.disabled = !metodo;
}

function cerrarPago() {
    const modal = document.getElementById("modal-pago");
    if (modal) modal.classList.remove("activo");
    operacionPagoPendiente = null;
}

function registrarCompra(producto, metodoPago) {
    producto.disponibilidad--;
    misCompras.push({
        ...producto,
        metodoPago,
        estadoPago: "Demostración / pago no procesado",
        imagenes: [...(producto.imagenes || [])],
        especificaciones: [...(producto.especificaciones || [])]
    });
}

function comprar(id) {
    abrirMenuPago("producto", id);
}

function comprarCarrito() {
    abrirMenuPago("carrito");
}

function confirmarPago() {
    if (!operacionPagoPendiente) return;
    const selector = document.getElementById("metodo-pago");
    const metodoPago = selector?.value;
    if (!metodoPago) { alert("Selecciona un método de pago."); return; }

    if (operacionPagoPendiente.tipo === "premium") {
        planSeleccionado = "premium";
        localStorage.setItem("novaMarketPlanVendedor", "premium");
        cerrarPago();
        mostrarOpcionesTipoPublicacion();
        alert("Plan Premium seleccionado en modo demostración. El cobro todavía no está habilitado.");
        return;
    }

    if (operacionPagoPendiente.tipo === "producto") {
        const producto = obtenerPublicacion(operacionPagoPendiente.id);
        if (!producto || producto.disponibilidad <= 0) { cerrarPago(); alert("El producto ya no está disponible."); return; }
        registrarCompra(producto, metodoPago);
    } else if (operacionPagoPendiente.tipo === "carrito") {
        const cantidades = {};
        carrito.forEach(producto => cantidades[producto.id] = (cantidades[producto.id] || 0) + 1);
        for (const productoId in cantidades) {
            const producto = obtenerPublicacion(productoId);
            if (!producto || producto.disponibilidad < cantidades[productoId]) {
                cerrarPago(); alert(`Ya no hay suficientes existencias de ${producto?.nombre || "un producto"}.`); return;
            }
        }
        carrito.forEach(producto => registrarCompra(producto, metodoPago));
        carrito = [];
    }

    cerrarPago();
    actualizarContadores();
    alert("Pedido registrado en modo demostración. No se realizó ningún cobro real.");
    mostrar("perfil");
}

/* =====================================
   PERFIL
===================================== */
function mostrarPerfil() { mostrarCompras(); mostrarCitas(); }

function mostrarCompras() {
    const contenedor = document.getElementById("contenedor-compras");
    if (!contenedor) return;
    contenedor.innerHTML = "";
    if (!misCompras.length) { contenedor.innerHTML = `<div class="mensaje-vacio">Todavía no has realizado compras.</div>`; return; }
    misCompras.forEach(producto => {
        const tarjeta = document.createElement("article");
        tarjeta.className = "tarjeta";
        tarjeta.innerHTML = `
            <img src="${escaparHTML(obtenerImagen(producto))}" class="imagen-publicacion" alt="${escaparHTML(producto.nombre)}">
            <div class="informacion"><h3>${escaparHTML(producto.nombre)}</h3>
            <p>${escaparHTML(producto.descripcion)}</p>
            <p><strong>Vendedor:</strong> ${escaparHTML(producto.vendedor || "No especificado")}</p>
            ${(producto.especificaciones || []).length ? `<ul class="lista-especificaciones">${producto.especificaciones.map(item => `<li>${escaparHTML(item)}</li>`).join("")}</ul>` : ""}
            <div class="precio">${formatoPrecio(producto.precio)}</div><span class="estado-compra">Compra realizada</span></div>`;
        contenedor.appendChild(tarjeta);
    });
}

function mostrarCitas() {
    const contenedor = document.getElementById("contenedor-citas");
    if (!contenedor) return;
    contenedor.innerHTML = "";
    if (!citasAgendadas.length) { contenedor.innerHTML = `<div class="mensaje-vacio">No tienes citas pendientes.</div>`; return; }
    citasAgendadas.forEach((cita, indice) => {
        const tarjeta = document.createElement("article");
        tarjeta.className = "tarjeta tarjeta-cita";
        const fechaBonita = new Date(cita.fecha + "T12:00:00").toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
        tarjeta.innerHTML = `<div class="informacion"><h3>${escaparHTML(cita.nombreServicio)}</h3>
            <p><strong>Fecha:</strong> ${fechaBonita}</p><p><strong>Hora:</strong> ${escaparHTML(cita.hora)}</p>
            <span class="estado-cita">Pendiente</span><br><br>
            <button class="boton-eliminar" onclick="cancelarCita(${indice})">Cancelar cita</button></div>`;
        contenedor.appendChild(tarjeta);
    });
}

function cancelarCita(indice) {
    if (!confirm("¿Deseas cancelar esta cita?")) return;
    citasAgendadas.splice(indice, 1);
    mostrarCitas();
}

/* =====================================
   BUSCADOR
===================================== */
function buscar() {
    const campo = document.getElementById("busqueda");
    const texto = (campo?.value || "").toLowerCase().trim();
    const resultados = publicaciones.filter(publicacion =>
        publicacion.nombre.toLowerCase().includes(texto) ||
        publicacion.descripcion.toLowerCase().includes(texto) ||
        (publicacion.vendedor || "").toLowerCase().includes(texto) ||
        (publicacion.tipo || "").toLowerCase().includes(texto)
    );
    mostrar("catalogo");
    mostrarPublicaciones(resultados, "contenedor-catalogo");
}

/* =====================================
   CONTADORES
===================================== */
function actualizarContadores() {
    const contadorCarrito = document.getElementById("contador-carrito");
    const contadorFavoritos = document.getElementById("contador-favoritos");
    if (contadorCarrito) contadorCarrito.textContent = carrito.length;
    if (contadorFavoritos) contadorFavoritos.textContent = favoritos.length;
}

/* =====================================
   SISTEMA DE CITAS
===================================== */
function solicitarCita(id) {
    servicioSeleccionado = obtenerPublicacion(id);
    if (!servicioSeleccionado || servicioSeleccionado.tipo !== "servicio") return;
    document.getElementById("nombre-servicio-cita").textContent = servicioSeleccionado.nombre;
    const fecha = document.getElementById("fecha-cita");
    fecha.value = "";
    fecha.min = obtenerFechaActual();
    document.getElementById("hora-cita").innerHTML = `<option value="">Primero selecciona una fecha</option>`;
    document.getElementById("modal-cita").classList.add("activo");
}

function obtenerFechaActual() {
    const hoy = new Date();
    return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
}

function mostrarHorarios() {
    const fecha = document.getElementById("fecha-cita").value;
    const selector = document.getElementById("hora-cita");
    selector.innerHTML = "";
    if (!fecha || !servicioSeleccionado) { selector.innerHTML = `<option value="">Selecciona una fecha válida</option>`; return; }
    let horarios = servicioSeleccionado.horariosDisponibles || [];
    horarios = horarios.filter(hora => !citasAgendadas.some(cita => cita.servicioId === servicioSeleccionado.id && cita.fecha === fecha && cita.hora === hora));
    if (fecha === obtenerFechaActual()) {
        const ahora = new Date();
        const minutosActuales = ahora.getHours() * 60 + ahora.getMinutes();
        horarios = horarios.filter(hora => { const [h, m] = hora.split(":").map(Number); return h * 60 + m > minutosActuales; });
    }
    if (!horarios.length) { selector.innerHTML = `<option value="">No hay horarios disponibles</option>`; return; }
    selector.innerHTML = `<option value="">Selecciona un horario</option>`;
    horarios.forEach(hora => { const opcion = document.createElement("option"); opcion.value = hora; opcion.textContent = hora; selector.appendChild(opcion); });
}

function confirmarCita() {
    if (!servicioSeleccionado) return;
    const fecha = document.getElementById("fecha-cita").value;
    const hora = document.getElementById("hora-cita").value;
    if (!fecha || !hora) { alert("Selecciona una fecha y un horario."); return; }
    if (fecha < obtenerFechaActual()) { alert("No puedes seleccionar una fecha anterior a hoy."); return; }
    const ocupado = citasAgendadas.some(cita => cita.servicioId === servicioSeleccionado.id && cita.fecha === fecha && cita.hora === hora);
    if (ocupado) { alert("Ese horario ya está ocupado."); mostrarHorarios(); return; }
    citasAgendadas.push({ servicioId: servicioSeleccionado.id, nombreServicio: servicioSeleccionado.nombre, fecha, hora, estado: "Pendiente" });
    alert("¡Tu cita ha sido agendada correctamente!");
    cerrarCita();
    mostrarCitas();
}

function cerrarCita() {
    document.getElementById("modal-cita").classList.remove("activo");
    servicioSeleccionado = null;
}

/* =====================================
   PLANES PARA PUBLICAR
===================================== */
function renderizarPlanesPublicacion() {
    const opciones = document.querySelector("#vender .opciones-publicacion");
    const formulario = document.getElementById("formulario-publicacion");
    if (!opciones || !formulario) return;
    formulario.innerHTML = "";
    imagenesSeleccionadas = [];

    if (planSeleccionado) {
        mostrarOpcionesTipoPublicacion();
        return;
    }

    opciones.innerHTML = `
        <div class="planes-intro">
            <span class="planes-etiqueta">NOVA MARKET · PUBLICACIONES</span>
            <h3>Elige cómo quieres publicar</h3>
            <p>Selecciona el plan que mejor se adapte a tu negocio antes de agregar un producto o servicio.</p>
        </div>
        <div class="planes-grid">
            <article class="plan-card">
                <div class="plan-icono">◈</div>
                <span class="plan-tipo">PLAN NORMAL</span>
                <h3>Normal</h3>
                <p class="plan-resumen">Lo esencial para comenzar a vender.</p>
                <ul>
                    <li>✓ Publicación estándar en el catálogo</li>
                    <li>✓ Hasta 5 imágenes por publicación</li>
                    <li>✓ Descripción y datos completos</li>
                    <li>✓ Productos con carrito o servicios con citas</li>
                </ul>
                <button class="boton-principal plan-boton" onclick="seleccionarPlan('normal')">Elegir Normal</button>
            </article>
            <article class="plan-card plan-card-premium">
                <div class="plan-recomendado">MÁS DESTACADO</div>
                <div class="plan-icono">✦</div>
                <span class="plan-tipo">PLAN PREMIUM</span>
                <h3>Premium</h3>
                <div class="plan-precio">Precio: <strong>?</strong><small>Por definir</small></div>
                <p class="plan-resumen">Dale mayor presencia visual a tu publicación.</p>
                <ul>
                    <li>✓ Distintivo Premium visible en el catálogo</li>
                    <li>✓ Tarjeta con diseño destacado</li>
                    <li>✓ Hasta 5 imágenes por publicación</li>
                    <li>✓ Descripción y datos completos</li>
                    <li>✓ Productos con carrito o servicios con citas</li>
                </ul>
                <button class="boton-principal plan-boton" onclick="seleccionarPlan('premium')">Elegir Premium</button>
            </article>
        </div>
        <p class="planes-nota">Los planes son una demostración visual dentro de NOVA MARKET. No se realiza ningún cobro ni pago real.</p>`;
}

function seleccionarPlan(plan) {
    if (plan === "premium") {
        abrirMenuPago("premium");
        return;
    }
    planSeleccionado = "normal";
    localStorage.setItem("novaMarketPlanVendedor", "normal");
    mostrarOpcionesTipoPublicacion();
}

function mostrarOpcionesTipoPublicacion() {
    const opciones = document.querySelector("#vender .opciones-publicacion");
    if (!opciones || !planSeleccionado) return;
    const premium = planSeleccionado === "premium";
    opciones.innerHTML = `
        <div class="plan-elegido">
            <div><span class="plan-tipo">PLAN SELECCIONADO</span><h3>${premium ? "✦ Premium" : "◈ Normal"}</h3>
            <p>${premium ? "Tu publicación tendrá un distintivo y una tarjeta destacada." : "Tu publicación aparecerá con el diseño estándar."}</p></div>
            <button class="boton-cambiar-plan" onclick="cambiarPlanPublicacion()">Cambiar plan</button>
        </div>
        <div class="tipo-publicacion-opciones">
            <h3>¿Qué deseas publicar?</h3>
            <button class="boton-principal" onclick="mostrarFormulario('producto')">📦 Publicar producto</button>
            <button class="boton-principal" onclick="mostrarFormulario('servicio')">🛠️ Publicar servicio</button>
        </div>`;
}

function cambiarPlanPublicacion() {
    planSeleccionado = null;
    localStorage.removeItem("novaMarketPlanVendedor");
    const formulario = document.getElementById("formulario-publicacion");
    if (formulario) formulario.innerHTML = "";
    renderizarPlanesPublicacion();
}

/* =====================================
   FORMULARIO DE VENTA
===================================== */
function mostrarFormulario(tipo) {
    if (!planSeleccionado) {
        renderizarPlanesPublicacion();
        return;
    }
    const contenedor = document.getElementById("formulario-publicacion");
    imagenesSeleccionadas = [];
    let camposExtra = "";

    if (tipo === "producto") {
        camposExtra = `
            <h4>Características del producto</h4>
            <div class="grupo-campos">
                ${campoTexto("tamano-publicacion", "Tamaño", "Ej. Mediano, 20 cm")}
                ${campoTexto("material-publicacion", "Material", "Ej. Plástico, metal...")}
                ${campoTexto("color-publicacion", "Color", "Ej. Negro")}
                ${campoTexto("marca-publicacion", "Marca", "Nombre de la marca")}
                ${campoTexto("modelo-publicacion", "Modelo", "Modelo del producto")}
                ${campoTexto("peso-publicacion", "Peso", "Ej. 500 gramos")}
                <div class="campo-formulario campo-completo"><label for="otras-especificaciones">Otras características</label><textarea id="otras-especificaciones" placeholder="Agrega otras características importantes..."></textarea></div>
                <div class="campo-formulario campo-completo"><label for="disponibilidad-publicacion">Cantidad disponible</label><input type="number" id="disponibilidad-publicacion" min="1" step="1" value="1" required></div>
            </div>`;
    } else {
        camposExtra = `
            <h4>Información del servicio</h4>
            <div class="grupo-campos">
                <div class="campo-formulario campo-completo"><label for="modalidad-publicacion">Modalidad del servicio</label>
                    <select id="modalidad-publicacion" required><option value="">Selecciona una modalidad</option><option value="A domicilio">A domicilio</option><option value="En establecimiento">En establecimiento</option><option value="A domicilio y en establecimiento">Ambas modalidades</option></select></div>
                <div class="campo-formulario campo-completo"><label for="ubicacion-publicacion">Ubicación o dirección del establecimiento</label><input type="text" id="ubicacion-publicacion" placeholder="Ej. Centro, Chicoloapan..." required></div>
                <div class="campo-formulario campo-completo"><label for="horarios-publicacion">Horario de atención</label><input type="text" id="horarios-publicacion" placeholder="Ej. Lunes a viernes, 9:00 AM - 6:00 PM" required></div>
                <div class="campo-formulario campo-completo"><label for="horas-disponibles-publicacion">Horas disponibles para citas</label><input type="text" id="horas-disponibles-publicacion" placeholder="09:00, 10:00, 11:00, 12:00" required><span class="campo-ayuda">Separa cada hora con una coma y utiliza el formato de 24 horas.</span></div>
            </div>`;
    }

    contenedor.innerHTML = `
        <form class="formulario-publicacion" onsubmit="publicar(event, '${tipo}')">
            <div class="formulario-plan-activo"><span>${planSeleccionado === "premium" ? "✦ PLAN PREMIUM" : "◈ PLAN NORMAL"}</span><button type="button" onclick="cambiarPlanPublicacion()">Cambiar plan</button></div>
            <h3>${tipo === "producto" ? "Publicar un producto" : "Publicar un servicio"}</h3>
            <div class="contenedor-formulario">
                <div class="panel-imagenes"><h4>Imágenes de la publicación</h4>
                    <p class="texto-imagenes">Agrega fotografías para mostrar mejor tu producto o servicio.</p>
                    <div class="zona-imagenes">
                        <label for="imagenes-publicacion" class="boton-subir-imagenes"><span class="icono-subir">＋</span><strong>Agregar imágenes</strong><small>JPG, PNG o WEBP</small><small>Máximo 5 imágenes</small></label>
                        <input type="file" id="imagenes-publicacion" accept="image/jpeg,image/png,image/webp" multiple onchange="cargarImagenes(this.files)">
                        <div id="lista-imagenes" class="lista-imagenes"></div>
                        <p id="contador-imagenes" class="contador-imagenes">0 de 5 imágenes</p>
                    </div>
                </div>
                <div class="panel-datos"><h4>Información general</h4>
                    <div class="grupo-campos">
                        <div class="campo-formulario campo-completo"><label for="nombre-publicacion">Nombre del ${tipo === "producto" ? "producto" : "servicio"}</label><input type="text" id="nombre-publicacion" placeholder="Escribe el nombre" maxlength="100" required></div>
                        <div class="campo-formulario campo-completo"><label for="vendedor-publicacion">Nombre del vendedor o empresa</label><input type="text" id="vendedor-publicacion" placeholder="Ej. Mi tienda o nombre de la empresa" maxlength="100" required></div>
                        <div class="campo-formulario campo-completo"><label for="descripcion-publicacion">Descripción</label><textarea id="descripcion-publicacion" placeholder="Describe detalladamente tu publicación..." maxlength="1000" required></textarea></div>
                        <div class="campo-formulario campo-completo"><label for="precio-publicacion">Precio en pesos mexicanos</label><input type="number" id="precio-publicacion" min="0.01" step="0.01" placeholder="Ej. 599" required></div>
                    </div>
                    ${camposExtra}
                    <button type="submit" class="boton-principal boton-publicar">Publicar en NOVA MARKET</button>
                </div>
            </div>
        </form>`;
}

function campoTexto(id, etiqueta, placeholder) {
    return `<div class="campo-formulario"><label for="${id}">${etiqueta}</label><input type="text" id="${id}" placeholder="${placeholder}"></div>`;
}

/* =====================================
   CARGAR Y ADMINISTRAR IMÁGENES
===================================== */
async function cargarImagenes(archivos) {
    for (const archivo of Array.from(archivos)) {
        if (imagenesSeleccionadas.length >= 5) { alert("Solo puedes agregar un máximo de 5 imágenes."); break; }
        if (!["image/jpeg", "image/png", "image/webp"].includes(archivo.type)) { alert("Solo se permiten imágenes JPG, PNG o WEBP."); continue; }
        if (archivo.size > 3 * 1024 * 1024) { alert(`La imagen ${archivo.name} supera el límite de 3 MB.`); continue; }
        try {
            const imagen = await new Promise((resolve, reject) => {
                const lector = new FileReader();
                lector.onload = () => resolve(lector.result);
                lector.onerror = () => reject(new Error("No se pudo leer la imagen."));
                lector.readAsDataURL(archivo);
            });
            imagenesSeleccionadas.push(imagen);
        } catch (error) { alert("Ocurrió un problema al cargar una imagen."); }
    }
    actualizarVistaImagenes();
    const entrada = document.getElementById("imagenes-publicacion");
    if (entrada) entrada.value = "";
}

function actualizarVistaImagenes() {
    const contenedor = document.getElementById("lista-imagenes");
    const contador = document.getElementById("contador-imagenes");
    if (!contenedor || !contador) return;
    contenedor.innerHTML = "";
    imagenesSeleccionadas.forEach((imagen, indice) => {
        const elemento = document.createElement("div");
        elemento.className = "vista-imagen";
        const fotografia = document.createElement("img"); fotografia.src = imagen; fotografia.alt = `Imagen ${indice + 1}`;
        const boton = document.createElement("button"); boton.type = "button"; boton.className = "eliminar-imagen"; boton.textContent = "×"; boton.title = "Eliminar imagen"; boton.onclick = () => eliminarImagen(indice);
        elemento.append(fotografia, boton); contenedor.appendChild(elemento);
    });
    contador.textContent = `${imagenesSeleccionadas.length} de 5 imágenes`;
}

function eliminarImagen(indice) { imagenesSeleccionadas.splice(indice, 1); actualizarVistaImagenes(); }

/* =====================================
   PUBLICAR PRODUCTO O SERVICIO
===================================== */
function publicar(event, tipo) {
    event.preventDefault();
    const nombre = document.getElementById("nombre-publicacion").value.trim();
    const vendedor = document.getElementById("vendedor-publicacion").value.trim();
    const descripcion = document.getElementById("descripcion-publicacion").value.trim();
    const precio = Number(document.getElementById("precio-publicacion").value);

    if (!nombre || !vendedor || !descripcion || !Number.isFinite(precio) || precio <= 0) { alert("Completa correctamente todos los datos."); return; }
    if (!imagenesSeleccionadas.length) { alert("Agrega al menos una imagen a tu publicación."); return; }
    if (imagenesSeleccionadas.length > 5) { alert("Solo puedes agregar un máximo de 5 imágenes."); return; }

    const nuevaPublicacion = { id: Date.now(), tipo, plan: planSeleccionado || "normal", nombre, vendedor, descripcion, precio, imagenes: [...imagenesSeleccionadas], imagen: imagenesSeleccionadas[0] };

    if (tipo === "producto") {
        const disponibilidad = Number(document.getElementById("disponibilidad-publicacion").value);
        if (!Number.isInteger(disponibilidad) || disponibilidad < 1) { alert("Ingresa una cantidad disponible válida."); return; }
        const campos = [
            ["tamano-publicacion", "Tamaño"], ["material-publicacion", "Material"], ["color-publicacion", "Color"],
            ["marca-publicacion", "Marca"], ["modelo-publicacion", "Modelo"], ["peso-publicacion", "Peso"]
        ];
        nuevaPublicacion.especificaciones = campos.map(([id, etiqueta]) => {
            const valor = document.getElementById(id).value.trim();
            return valor ? `${etiqueta}: ${valor}` : "";
        }).filter(Boolean);
        const otras = document.getElementById("otras-especificaciones").value.trim();
        if (otras) nuevaPublicacion.especificaciones.push(`Otras características: ${otras}`);
        nuevaPublicacion.disponibilidad = disponibilidad;
    } else {
        const modalidad = document.getElementById("modalidad-publicacion").value;
        const ubicacion = document.getElementById("ubicacion-publicacion").value.trim();
        const horarios = document.getElementById("horarios-publicacion").value.trim();
        const horasTexto = document.getElementById("horas-disponibles-publicacion").value;
        const horariosDisponibles = horasTexto.split(",").map(hora => hora.trim()).filter(hora => /^([01]\d|2[0-3]):[0-5]\d$/.test(hora));
        if (!modalidad || !ubicacion || !horarios || !horariosDisponibles.length) { alert("Completa los datos del servicio y revisa el formato de las horas."); return; }
        nuevaPublicacion.modalidad = modalidad;
        nuevaPublicacion.ubicacion = ubicacion;
        nuevaPublicacion.horarios = horarios;
        nuevaPublicacion.horariosDisponibles = [...new Set(horariosDisponibles)];
    }

    publicaciones.push(nuevaPublicacion);
    alert("¡Tu publicación se agregó correctamente!");
    imagenesSeleccionadas = [];
    // El plan elegido se conserva para las siguientes publicaciones.
    document.getElementById("formulario-publicacion").innerHTML = "";
    tipoActual = "todos";
    mostrar("catalogo");
    filtrarTipo("todos");
}

/* =====================================
   INICIAR NOVA MARKET
===================================== */
actualizarContadores();
mostrarPublicaciones(publicaciones, "contenedor-productos");
mostrarPublicaciones(publicaciones, "contenedor-catalogo");