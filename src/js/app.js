var productosCache = {};
var carritoItems = [];

function cargarTabla() {
	var contTabla = document.getElementById("contTabla");
	if (!contTabla) { return; }

	var sol = new XMLHttpRequest();
	var datos = new FormData();

	datos.append("opcion", "productos");
	datos.append("accion", "cargar");

	sol.addEventListener("load", function () {
		procesarRespuestaJson(sol, contTabla, "No hay productos registrados.");
	});

	sol.addEventListener("error", function () {
		var msgRed = "Error de red al intentar cargar la tabla de productos.";
		if (typeof mostrarAviso === "function") {
			mostrarAviso(msgRed, "danger");
		} else {
			console.error(msgRed);
		}
	});

	sol.open("POST", "./api/modelo.php");
	sol.send(datos);
}

function buscar(texto) {
	var contTabla = document.getElementById("contTabla");
	if (!contTabla) { return; }

	var sol = new XMLHttpRequest();
	var datos = new FormData();

	datos.append("opcion", "productos");
	datos.append("accion", "buscar");
	datos.append("q", (texto || "").trim());

	sol.addEventListener("load", function () {
		procesarRespuestaJson(sol, contTabla, "No se encontraron productos.");
	});

	sol.addEventListener("error", function () {
		var msgRed = "Error de red al intentar conectar con el servidor.";
		if (typeof mostrarAviso === "function") {
			mostrarAviso(msgRed, "danger");
		} else {
			console.error(msgRed);
		}
	});

	sol.open("POST", "./api/modelo.php");
	sol.send(datos);
}

function procesarRespuestaJson(sol, contTabla, mensajeVacio) {
	if (sol.readyState !== 4) { return; }

	var textoResp = sol.responseText || "";
	var resp = null;

	try {
		resp = JSON.parse(textoResp);
	} catch (err) {
		console.error("Respuesta recibida del servidor:", textoResp);
		mostrarAviso("La respuesta del servidor no tiene formato JSON válido.", "danger");
		return;
	}

	if (sol.status === 200 && resp && resp.status === "success") {
		if (typeof resp.data === "string") {
			contTabla.innerHTML = resp.data.trim() !== ""
				? resp.data
				: "<tr><td colspan='7' class='text-secondary'>" + escaparHtml(mensajeVacio) + "</td></tr>";
			return;
		}

		renderizarFilasProductos(contTabla, resp.data, mensajeVacio);
		return;
	}

	var mensajeError = (resp && resp.message) ? resp.message : ("No se pudo consultar el servidor (HTTP " + sol.status + ")");
	mostrarAviso(mensajeError, "danger");
}

function renderizarFilasProductos(contTabla, items, mensajeVacio) {
	productosCache = {};

	if (typeof actualizarResumenPOS === "function") {
		actualizarResumenPOS(items);
	}

	if (!Array.isArray(items) || items.length === 0) {
		contTabla.innerHTML = "<tr><td colspan='7' class='text-secondary'>" + escaparHtml(mensajeVacio) + "</td></tr>";
		return;
	}

	var filas = items.map(function (p) {
		var id = Number(p.id) || 0;
		var nombre = String(p.nombre ?? "");
		var precioUnitario = Number(p.precio_unitario) || 0;
		var stockActual = Number(p.stock_actual) || 0;
		var stockMinimo = Number(p.stock_minimo) || 0;
		var esOptimo = stockActual > stockMinimo;
		var estadoStock = esOptimo ? "Optimo" : "Critico";
		var badgeClase = esOptimo ? "bg-success" : "bg-danger";
		var categoria = p.categoria_nombre ?? p.categoria ?? "";

		if (id > 0) {
			productosCache[id] = {
				id: id,
				sku: String(p.sku ?? ""),
				nombre: nombre,
				categoria: String(categoria),
				precio_unitario: precioUnitario,
				stock_actual: stockActual,
				stock_minimo: stockMinimo
			};
		}

		var deshabilitado = stockActual <= 0 ? " disabled" : "";

		return (
			"<tr>" +
				"<td>" + escaparHtml(p.sku) + "</td>" +
				"<td>" + escaparHtml(nombre) + "</td>" +
				"<td class='d-none d-md-table-cell'>" + escaparHtml(categoria) + "</td>" +
				"<td>$" + escaparHtml(precioUnitario.toFixed(2)) + "</td>" +
				"<td>" + stockActual + "</td>" +
				"<td><span class='badge " + badgeClase + "'>" + estadoStock + "</span></td>" +
				"<td>" +
					"<button type='button' class='btn btn-sm btn-acento' onclick='agregar(" + id + ")'" + deshabilitado + ">" +
						" Agregar" +
					"</button>" +
				"</td>" +
			"</tr>"
		);
	});

	contTabla.innerHTML = filas.join("");
}

function escaparHtml(valor) {
	return String(valor ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function agregar(idProducto) {
	var prod = productosCache[Number(idProducto)];
	if (!prod) { return; }

	var existente = carritoItems.find(function (item) {
		return item.id === prod.id;
	});

	if (existente) {
		if (prod.stock_actual > 0 && existente.cantidad >= prod.stock_actual) {
			if (typeof mostrarAviso === "function") {
				mostrarAviso("No hay más stock disponible para " + prod.nombre + ".", "warning");
			}
			return;
		}
		existente.cantidad += 1;
	} else {
		if (prod.stock_actual <= 0) {
			if (typeof mostrarAviso === "function") {
				mostrarAviso("El producto " + prod.nombre + " no tiene stock disponible.", "warning");
			}
			return;
		}
		carritoItems.push({
			id: prod.id,
			nombre: prod.nombre,
			precio_unitario: prod.precio_unitario,
			cantidad: 1
		});
	}

	renderizarCarrito();
}

function renderizarCarrito() {
	var tbodyCarrito = document.getElementById("carrito");
	var spanTotal = document.getElementById("total");
	if (!tbodyCarrito) { return; }

	if (carritoItems.length === 0) {
		tbodyCarrito.innerHTML =
			"<tr><td colspan='3' class='text-secondary'>Agrega productos desde la tabla.</td></tr>";
		if (spanTotal) {
			spanTotal.textContent = "$0.00";
		}
		return;
	}

	var totalGeneral = 0;

	var filas = carritoItems.map(function (item) {
		var subtotal = (Number(item.precio_unitario) || 0) * (Number(item.cantidad) || 0);
		totalGeneral += subtotal;

		return (
			"<tr>" +
				"<td class='carrito-nombre'>" + escaparHtml(item.nombre) + "</td>" +
				"<td class='carrito-cant'>" +
					"<div class='d-inline-flex align-items-center gap-1 flex-nowrap'>" +
						"<button type='button' class='btn btn-sm btn-outline-secondary px-2 py-0 flex-shrink-0' onclick='cambiarCantidadCarrito(" + item.id + ", -1)' aria-label='Restar'>-</button>" +
						"<span class='px-1 fw-semibold flex-shrink-0'>" + item.cantidad + "</span>" +
						"<button type='button' class='btn btn-sm btn-outline-secondary px-2 py-0 flex-shrink-0' onclick='cambiarCantidadCarrito(" + item.id + ", 1)' aria-label='Sumar'>+</button>" +
					"</div>" +
				"</td>" +
				"<td class='carrito-subtotal text-end'>$" + subtotal.toFixed(2) + "</td>" +
			"</tr>"
		);
	});

	tbodyCarrito.innerHTML = filas.join("");

	if (spanTotal) {
		spanTotal.textContent = "$" + totalGeneral.toFixed(2);
	}
}

function cambiarCantidadCarrito(idProducto, delta) {
	var indice = carritoItems.findIndex(function (item) {
		return item.id === Number(idProducto);
	});
	if (indice === -1) { return; }

	var item = carritoItems[indice];
	var prod = productosCache[item.id];
	var nuevaCantidad = item.cantidad + delta;

	if (nuevaCantidad <= 0) {
		carritoItems.splice(indice, 1);
	} else if (prod && prod.stock_actual > 0 && nuevaCantidad > prod.stock_actual) {
		if (typeof mostrarAviso === "function") {
			mostrarAviso("Stock máximo alcanzado (" + prod.stock_actual + ") para " + item.nombre + ".", "warning");
		}
		return;
	} else {
		item.cantidad = nuevaCantidad;
	}

	renderizarCarrito();
}

function confirmarCarrito() {
	if (!Array.isArray(carritoItems) || carritoItems.length === 0) {
		var msgVacio = "El carrito está vacío. Agrega al menos un producto antes de confirmar.";
		if (typeof mostrarAviso === "function") {
			mostrarAviso(msgVacio, "warning");
		}
		return;
	}

	var textareaObs = document.getElementById("observaciones");
	var observaciones = textareaObs ? textareaObs.value.trim() : "";

	var sol = new XMLHttpRequest();
	var datos = new FormData();

	datos.append("opcion", "movimientos");
	datos.append("accion", "confirmar");
	datos.append("observaciones", observaciones);
	// Enviamos el arreglo de productos del carrito como JSON
	datos.append("items", JSON.stringify(carritoItems));

	sol.addEventListener("load", function () {
		if (sol.readyState !== 4) { return; }

		var textoResp = sol.responseText || "";
		var resp = null;
		var esJson = false;

		try {
			resp = JSON.parse(textoResp);
			esJson = true;
		} catch (err) {
			esJson = false;
		}

		if (sol.status === 200 && (!esJson || (resp && resp.status === "success"))) {
			var msgOk = (esJson && resp.message) ? resp.message : "Movimientos de stock registrados correctamente.";

			if (typeof mostrarAviso === "function") {
				mostrarAviso(msgOk, "success");
			}

			// Limpiar carrito, observaciones y refrescar tabla de productos
			carritoItems = [];
			if (textareaObs) { textareaObs.value = ""; }
			renderizarCarrito();
			if (typeof cargarTabla === "function") {
				cargarTabla();
			}
			return;
		}

		var msgError = (esJson && resp && resp.message) ? resp.message : (textoResp.trim() || "No se pudo confirmar el movimiento (HTTP " + sol.status + ")");

		if (typeof mostrarAviso === "function") {
			mostrarAviso(msgError, "danger");
		} else {
			console.error(msgError);
		}
	});

	sol.addEventListener("error", function () {
		var msgRed = "Error de red al intentar confirmar los movimientos.";
		if (typeof mostrarAviso === "function") {
			mostrarAviso(msgRed, "danger");
		} else {
			console.error(msgRed);
		}
	});

	sol.open("POST", "./api/modelo.php");
	sol.send(datos);
}

function mostrarAviso(mensaje, tipo) {
	var texto = String(mensaje ?? "");
	var claseTipo = tipo || "info";
	var toastEl = document.getElementById("aviso");
	var textoEl = document.getElementById("avisoTexto");

	if (toastEl && textoEl && typeof bootstrap !== "undefined" && bootstrap.Toast) {
		textoEl.textContent = texto;

		toastEl.classList.remove(
			"text-bg-success",
			"text-bg-danger",
			"text-bg-warning",
			"text-bg-info",
			"bg-success",
			"bg-danger",
			"bg-warning",
			"bg-info",
			"text-white"
		);

		if (claseTipo === "success") {
			toastEl.classList.add("text-bg-success");
		} else if (claseTipo === "danger" || claseTipo === "error") {
			toastEl.classList.add("text-bg-danger");
		} else if (claseTipo === "warning") {
			toastEl.classList.add("text-bg-warning");
		} else {
			toastEl.classList.add("text-bg-info");
		}

		var instanciaToast = bootstrap.Toast.getOrCreateInstance(toastEl, { delay: 3500 });
		instanciaToast.show();
		return;
	}

	console.log("[" + claseTipo + "] " + texto);
	alert(texto);
}

function actualizarResumenPOS(items) {
	var elTotal = document.getElementById("totalProductos");
	var elBajo = document.getElementById("stockBajo");
	var elValor = document.getElementById("valorInventario");

	var lista = Array.isArray(items) ? items : [];
	var alertas = 0;
	var valorTotal = 0;

	lista.forEach(function (p) {
		var precio = Number(p.precio_unitario) || 0;
		var actual = Number(p.stock_actual) || 0;
		var minimo = Number(p.stock_minimo) || 0;

		if (actual <= minimo) {
			alertas++;
		}
		valorTotal += precio * actual;
	});

	if (elTotal) { elTotal.textContent = String(lista.length); }
	if (elBajo) { elBajo.textContent = String(alertas); }
	if (elValor) {
		elValor.textContent = "$" + valorTotal.toLocaleString("es-MX", {
			minimumFractionDigits: 2,
			maximumFractionDigits: 2
		});
	}
}